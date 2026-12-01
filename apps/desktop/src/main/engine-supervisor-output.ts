import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

export const maxOutputLineLength = 16_384;

const logOutputLine = (stream: "stdout" | "stderr", line: string) => {
  const fields = { line, stream };
  if (stream === "stdout") return Effect.logInfo("Engine output", fields);
  return Effect.logWarning("Engine output", fields);
};

const boundOutputSegment = (lineLength: number, segment: string) => {
  if (!segment) return [lineLength, []] as const;
  const available = maxOutputLineLength - lineLength;
  if (segment.length <= available) return [lineLength + segment.length, [segment]] as const;
  const remainder = segment.slice(available);
  const remainderCount = Math.ceil(remainder.length / maxOutputLineLength);
  const chunks = Array.from({ length: remainderCount }, (_, index) => {
    const chunk = remainder.slice(index * maxOutputLineLength, (index + 1) * maxOutputLineLength);
    return index < remainderCount - 1 ? `${chunk}\n` : chunk;
  });
  const finalLength = remainder.length % maxOutputLineLength || maxOutputLineLength;
  return [finalLength, [`${segment.slice(0, available)}\n`, ...chunks]] as const;
};

const boundOutputChunk = (lineLength: number, text: string) =>
  text.split(/(\r\n|\r|\n)/).reduce(
    ([currentLength, output], token) => {
      if (/^(\r\n|\r|\n)$/.test(token)) return [0, [...output, token]] as const;
      const [nextLength, chunks] = boundOutputSegment(currentLength, token);
      return [nextLength, [...output, ...chunks]] as const;
    },
    [lineLength, []] as readonly [number, ReadonlyArray<string>],
  );

export const pipeOutput = (output: Stream.Stream<Uint8Array, unknown>, stream: "stdout" | "stderr") =>
  output.pipe(
    Stream.decodeText(),
    Stream.mapAccum(() => 0, boundOutputChunk),
    Stream.splitLines,
    Stream.runForEach((line) => logOutputLine(stream, line)),
    Effect.catch((error) => Effect.logWarning("Engine output stream failed", { error, stream })),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logError("Engine output stream crashed", { cause, stream }),
    ),
  );
