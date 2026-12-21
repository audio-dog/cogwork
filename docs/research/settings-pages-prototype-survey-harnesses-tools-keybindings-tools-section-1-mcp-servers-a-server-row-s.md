#### A server row [S]

- The row shows: an icon and the name; the address or command in a monospace font; a status note (optional); the actions. `Tools:545-605`
- The name has a tooltip with the full name. The address has a tooltip with the full address or command. `Tools:1038-1051`, `Tools:731-742`
- The icon is the icon that the server advertises, or the icon of its site. A command server has a different icon. `Tools:1019-1037`
- The address text for a command server is the command and its arguments with spaces between. For a URL server it is the URL. It never shows a secret. `con/agentTools:177-182`
- The name and icon are dimmed when the server is turned off. `Tools:474`, `Tools:561`
- Rows are in groups. The group headings are "Signed in", "Needs sign-in", "Other servers", in this order. `Tools:354-363`, `tools.logic:11`
- The headings show when there are two groups or more, or when the one group is not "Other servers". `tools.logic:142-143`
- In a group, rows sort by a rank, then by name. `tools.logic:100-115`, `tools.logic:135-138`
- The data for each row comes from the query `mcpGatewayServers`. Each server has `signIn` (`signed-in`, `signed-out`, `no-sign-in`, `unreachable`) and an optional `unavailable` (`turned-off`, `labs-off`, `runs-locally`, `insecure-address`). `Tools:193-196`, `con/provider:93-116`

Status notes. Each note is a coloured dot, a label, and a tooltip. [S] `Tools:675-729`, `tools.logic:59-98`

| Condition                                              | Label          | Tooltip                                                                                            | Dot     |
| ------------------------------------------------------ | -------------- | -------------------------------------------------------------------------------------------------- | ------- |
| Signed in, and turned off                              | "Turned off"   | "Turned off in settings. T3 Code still holds its sign-in."                                         | warning |
| Signed in, and a command server                        | "Local"        | "Runs on this machine. T3 Code still holds its sign-in."                                           | warning |
| Signed in, and plain HTTP to a different machine       | "Plain HTTP"   | "Plain HTTP to another machine; T3 Code won't send it a sign-in. T3 Code still holds its sign-in." | warning |
| Not signed in, and turned off                          | "Turned off"   | "Turned off in settings."                                                                          | muted   |
| Not signed in, and a command server                    | "Local"        | "Runs on this machine; agents start it themselves."                                                | ready   |
| Not signed in, and plain HTTP to a different machine   | "Plain HTTP"   | "Plain HTTP to another machine; T3 Code won't send it a sign-in."                                  | warning |
| The server did not answer                              | "Unreachable"  | "Couldn't reach it to check for a sign-in."                                                        | error   |
| No OAuth sign-in, a URL server with one header or more | "Uses headers" | "Uses the headers set here. Every agent gets it."                                                  | ready   |
| No OAuth sign-in, other                                | "No sign-in"   | "Needs no sign-in. Every agent gets it."                                                           | ready   |
| Signed in and usable, or in the group "Needs sign-in"  | no note        | —                                                                                                  | —       |

Actions of a row. They show only with `canManage`. [S] `Tools:511-543`

- Signed in: button "Sign out". While it works, the label is "Signing out…". The aria-label is the template "Sign out of ${server}". `Tools:477-487`
- Group "Needs sign-in": button "Sign in". The aria-label is "Sign in to ${server}". The button is the primary style when the server offers a sign-in. It is disabled when the server does not offer one (for example, the gateway is off). `Tools:488-497`, `Tools:465`
- Status "Unreachable": button "Check again". While it works, the label is "Checking…". The aria-label is "Check ${server} again". `Tools:498-508`
- Other states: no button. `Tools:509`
- A "more" button with an ellipsis icon. The aria-label is "More for ${server}". The menu has "Edit" and "Remove" (destructive). `Tools:517-540`
- The "more" button does not show for a server that has no entry in `mcpServers` of the environment settings. `Tools:514-515`
- The "more" button is disabled when the person cannot edit. A tooltip gives the cause. `Tools:518-526`, `Tools:745-776`

Toasts of the row. [S]

- "Signed out of ${server}" (success). "Couldn't sign out of ${server}" (error, with the error text). `Tools:429-437`
- "Removed ${server}" (success). "Couldn't remove ${server}" (error, with the error text). `Tools:453-461`
