import { randomUUID } from "node:crypto";

/**
 * @typedef {object} CursorAccount The state of one Cursor account.
 * @property {boolean} signedIn
 * @property {{ usedPercent: number, resetsAt: string } | null} usage `resetsAt` is an ISO time in UTC.
 *   `null` is an account with no limit.
 * @property {string | null} checkError The check of the account fails with this text.
 * @property {boolean} limitsError Only the read of the limits fails.
 * @property {boolean} paidPlan
 */

const answer = (response, status, body) =>
  response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

const bearerOf = (request) => /^Bearer (.+)$/.exec(request.headers.authorization ?? "")?.[1];

const invalidKey = { code: "error", message: "Invalid User API Key" };

// The order is the rule: the first one that holds gives the answer.
const exchangeFailures = [
  {
    holds: ({ signedIn }) => !signedIn,
    status: 401,
    body: () => invalidKey,
  },
  {
    holds: ({ paidPlan }) => !paidPlan,
    status: 403,
    body: () => ({ error: { code: "plan_required", message: "Not available for free users." } }),
  },
  {
    holds: ({ checkError }) => checkError !== null,
    status: 500,
    body: ({ checkError }) => ({ code: "error", message: checkError }),
  },
];

const usageBody = ({ usage }) => {
  if (usage !== null)
    return {
      billingCycleEnd: String(Date.parse(usage.resetsAt)),
      planUsage: { totalPercentUsed: usage.usedPercent },
    };
  // For an account with no limit, Cursor gives the time of the call as the two times (MA-223).
  const now = String(Date.now());
  return { billingCycleStart: now, billingCycleEnd: now };
};

/**
 * The fake `api2.cursor.sh`: the two calls of the check of a Cursor account.
 *
 * @param {{ accountOf: (key: string) => CursorAccount }} options `accountOf` runs at each call, so a
 *   state can change between two calls.
 * @returns {import("node:http").RequestListener}
 */
export const makeFakeCursorApi = ({ accountOf }) => {
  const keys = new Map();

  const exchangeKey = (request, response) => {
    const key = bearerOf(request);
    if (key === undefined) return answer(response, 401, invalidKey);
    const account = accountOf(key);
    const failure = exchangeFailures.find(({ holds }) => holds(account));
    if (failure !== undefined) return answer(response, failure.status, failure.body(account));
    const accessToken = randomUUID();
    keys.set(accessToken, key);
    answer(response, 200, { accessToken });
  };

  const readUsage = (request, response) => {
    const token = bearerOf(request);
    if (!keys.has(token)) return answer(response, 401, { code: "unauthenticated" });
    const account = accountOf(keys.get(token));
    if (account.limitsError)
      return answer(response, 500, { code: "error", message: "The limits could not be read." });
    answer(response, 200, usageBody(account));
  };

  const routes = {
    "POST /auth/exchange_user_api_key": exchangeKey,
    "POST /aiserver.v1.DashboardService/GetCurrentPeriodUsage": readUsage,
  };

  return (request, response) => {
    const route = routes[`${request.method} ${request.url}`];
    if (route === undefined) return answer(response, 404, { code: "not_found" });
    route(request, response);
  };
};
