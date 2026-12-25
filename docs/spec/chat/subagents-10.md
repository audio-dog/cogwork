# Subagents: the next sections of the area (part 10)

This file continues [subagents.md](subagents.md). It holds the next sections of that file.

## The terms that go

This row removes glossary entries. It bears on no feature.

<!-- decisions:rows MA-1013 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MA-1013** (decision, shared, proof: document) The build removes these glossary entries in the change that deletes their mechanism. In `packages/contracts/GLOSSARY-operations.md`: **Output action**, **Action plan**, **Agent input** and **Question**. In `packages/contracts/GLOSSARY-human-touchpoints.md`: **Approval** and **Choose an answer**. In `packages/engine/GLOSSARY-runs.md`: **Action entry** and **Refused result**. The index `packages/contracts/GLOSSARY.md` loses the same names. No code, text or glossary uses "Engine tool": the term is **Cogwork Tool** (TO-70). An **approval request** and an **agent question** are different terms, and they stay. · Reason: The deletion list of #1527, row 'Terms'. The entries describe the code on `main` until then. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7717873928) [2](https://github.com/audio-dog/cogwork/blob/main/packages/contracts/GLOSSARY-operations.md) [3](https://github.com/audio-dog/cogwork/blob/main/packages/contracts/GLOSSARY-human-touchpoints.md) [4](https://github.com/audio-dog/cogwork/blob/main/packages/engine/GLOSSARY-runs.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
