# The Workflow editor and the Run

This area is one feature: a **Workflow** that starts a **Run**. It has the place where a person writes
the Workflow, and what Cogwork does with it. The first half is the editor: the header, the composer with
the instructions and the settings of the agent, the view of the text, the conversation with the chat
agent beside it, and the import of a file. The second half is the life of a Run, from its first message
to its end: the holds before the start, the waits for a person, the limits, the continuations, and the
check of the result. The area also has the templates that Cogwork ships and the settings of the Runs.

In t3code, a workflow is a program with steps. In Cogwork it is one agent with its Triggers (WM-01).
The section "When" of the editor, the form that sends a message, and the agent of a chat thread that
writes a Workflow are in [Schedules and Triggers](./automation-schedule-triggers.md). The list of the Runs
and the queue "Needs you" are in a different area of this spec. The words are those of the glossaries.

## Workflows that start a Run

A person wants an agent to do a kind of work each time it arrives, with nobody at the screen. This
feature is how the person says what the agent does, and how Cogwork brings each Run to an end that the
person can trust.

<!-- decisions:features AU-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-05** (feature, In, AFK, proof: scenario) Workflows with agent steps, code steps, questions · Reason: Change (2026-12-15): A list of steps in one Workflow is a later feature. · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7746842195)
  - In t3code: TypeScript files in `~/.t3/workflows` chain agent steps, code steps, and questions to a person. Each step is saved, so a run continues after a restart. An agent can write the file with the `t3-workflows` skill.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowDefinitionEditor.tsx`
    - `.repos/t3code/apps/web/src/components/ComposerPromptEditorTiptap.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/apps/server/src/workflows/WorkflowRuntime.ts`
    - `.repos/t3code/apps/server/src/workflows/WorkflowEngine.ts`
    - `.repos/t3code/apps/server/src/workflows/WorkflowStore.ts`
    - `.repos/t3code/apps/server/src/workflows/workflowAgent.ts`
    - `.repos/t3code/apps/server/src/workflows/WorkflowAgentThreads.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/runOutput.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/RestartContinuation.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
  - Acceptance lines
    - In [workflow-editor-2.md](workflow-editor-2.md): AU-05.1, AU-05.2, AU-05.3, AU-05.4, AU-05.5, AU-05.6, AU-05.7, AU-05.8, AU-05.9, AU-05.10, AU-05.11, AU-05.12, AU-05.13, AU-05.14, AU-05.15, AU-05.16, AU-05.17, AU-05.18, AU-05.19, AU-05.20, AU-05.21, AU-05.22, AU-05.23, AU-05.24, AU-05.25, AU-05.26, AU-05.27, AU-05.28, AU-05.29, AU-05.30, AU-05.31, AU-05.32, AU-05.33, AU-05.34, AU-05.309, AU-05.310, AU-05.311, AU-05.312, AU-05.313, AU-05.314, AU-05.315, AU-05.316, AU-05.317, AU-05.318, AU-05.319, AU-05.320, AU-05.321, AU-05.322, AU-05.323, AU-05.324, AU-05.325, AU-05.326, AU-05.327, AU-05.328, AU-05.329, AU-05.330, AU-05.331, AU-05.332, AU-05.333, AU-05.334, AU-05.335, AU-05.336, AU-05.337
    - In [workflow-editor-3.md](workflow-editor-3.md): AU-05.338, AU-05.339, AU-05.340, AU-05.341, AU-05.342, AU-05.343, AU-05.344, AU-05.345, AU-05.346, AU-05.347, AU-05.348, AU-05.349, AU-05.350, AU-05.351, AU-05.352, AU-05.353, AU-05.354, AU-05.355, AU-05.356, AU-05.357, AU-05.358, AU-05.359, AU-05.360, AU-05.361, AU-05.362, AU-05.363, AU-05.364, AU-05.365, AU-05.366, AU-05.367, AU-05.368, AU-05.369, AU-05.370, AU-05.371, AU-05.372, AU-05.373, AU-05.374, AU-05.375, AU-05.376, AU-05.377, AU-05.378, AU-05.379, AU-05.380, AU-05.381, AU-05.382, AU-05.383, AU-05.384, AU-05.385, AU-05.386, AU-05.387, AU-05.388, AU-05.389, AU-05.390, AU-05.391, AU-05.392, AU-05.393, AU-05.394, AU-05.395, AU-05.35, AU-05.36, AU-05.37, AU-05.38
    - In [workflow-editor-4.md](workflow-editor-4.md): AU-05.39, AU-05.40, AU-05.41, AU-05.42, AU-05.43, AU-05.44, AU-05.45, AU-05.46, AU-05.47, AU-05.48, AU-05.49, AU-05.50, AU-05.51, AU-05.52, AU-05.53, AU-05.54, AU-05.55, AU-05.56, AU-05.57, AU-05.58, AU-05.59, AU-05.60, AU-05.61, AU-05.62, AU-05.63, AU-05.64, AU-05.65, AU-05.66, AU-05.67, AU-05.68, AU-05.69, AU-05.70, AU-05.71, AU-05.72, AU-05.73, AU-05.74, AU-05.75, AU-05.76, AU-05.77, AU-05.78, AU-05.79, AU-05.80, AU-05.81, AU-05.82, AU-05.83, AU-05.84, AU-05.85, AU-05.86, AU-05.87, AU-05.88, AU-05.89, AU-05.90, AU-05.91, AU-05.92, AU-05.93, AU-05.94, AU-05.95, AU-05.96, AU-05.97, AU-05.98, AU-05.99, AU-05.100, AU-05.101, AU-05.102, AU-05.103, AU-05.104
    - In [workflow-editor-5.md](workflow-editor-5.md): AU-05.105, AU-05.106, AU-05.107, AU-05.108, AU-05.109, AU-05.110, AU-05.111, AU-05.112, AU-05.113, AU-05.114, AU-05.115, AU-05.116, AU-05.117, AU-05.118, AU-05.119, AU-05.120, AU-05.121, AU-05.122, AU-05.123, AU-05.124, AU-05.125, AU-05.126, AU-05.127, AU-05.128, AU-05.129, AU-05.130, AU-05.131, AU-05.132, AU-05.133, AU-05.134, AU-05.135, AU-05.136, AU-05.137, AU-05.138, AU-05.139, AU-05.140, AU-05.141, AU-05.142, AU-05.143, AU-05.144, AU-05.145, AU-05.146, AU-05.147, AU-05.148, AU-05.149, AU-05.150, AU-05.151, AU-05.152, AU-05.153, AU-05.154, AU-05.155, AU-05.156, AU-05.157, AU-05.158, AU-05.159, AU-05.160, AU-05.161, AU-05.162, AU-05.163, AU-05.164, AU-05.165, AU-05.166
    - In [workflow-editor-6.md](workflow-editor-6.md): AU-05.167, AU-05.168, AU-05.169, AU-05.170, AU-05.171, AU-05.172, AU-05.173, AU-05.174, AU-05.175, AU-05.176, AU-05.177, AU-05.178, AU-05.179, AU-05.180, AU-05.181, AU-05.182, AU-05.183, AU-05.184, AU-05.185, AU-05.186, AU-05.187, AU-05.188, AU-05.189, AU-05.190, AU-05.191, AU-05.192, AU-05.193, AU-05.194, AU-05.195, AU-05.196, AU-05.197, AU-05.198, AU-05.199, AU-05.200, AU-05.201, AU-05.202, AU-05.203, AU-05.204, AU-05.205, AU-05.206, AU-05.207, AU-05.208, AU-05.209, AU-05.210, AU-05.211, AU-05.212, AU-05.213, AU-05.214, AU-05.215, AU-05.216, AU-05.217, AU-05.218, AU-05.219, AU-05.220, AU-05.221, AU-05.222
    - In [workflow-editor-7.md](workflow-editor-7.md): AU-05.223, AU-05.224, AU-05.225, AU-05.226, AU-05.227, AU-05.228, AU-05.229, AU-05.230, AU-05.231, AU-05.232, AU-05.233, AU-05.234, AU-05.235, AU-05.236, AU-05.237, AU-05.238, AU-05.239, AU-05.240, AU-05.241, AU-05.242, AU-05.243, AU-05.244, AU-05.245, AU-05.246, AU-05.247, AU-05.248, AU-05.249, AU-05.250, AU-05.251, AU-05.252, AU-05.253, AU-05.254, AU-05.255, AU-05.256, AU-05.257, AU-05.258, AU-05.259, AU-05.260, AU-05.261, AU-05.262, AU-05.263, AU-05.264, AU-05.265, AU-05.266, AU-05.267, AU-05.268, AU-05.269, AU-05.270, AU-05.271, AU-05.272, AU-05.273, AU-05.274, AU-05.275, AU-05.276, AU-05.277, AU-05.278, AU-05.279, AU-05.280, AU-05.281, AU-05.282, AU-05.283, AU-05.284, AU-05.285, AU-05.286, AU-05.287, AU-05.288, AU-05.289, AU-05.290
    - In [workflow-editor-8.md](workflow-editor-8.md): AU-05.291, AU-05.292, AU-05.293, AU-05.294, AU-05.295, AU-05.296, AU-05.297, AU-05.298, AU-05.299, AU-05.300, AU-05.301, AU-05.302, AU-05.303, AU-05.304, AU-05.305, AU-05.306, AU-05.307, AU-05.308
  - Rows that bear on it
    - In [workflow-editor-8.md](workflow-editor-8.md): CM-01, WM-03, AS-221, CM-04, CM-43, CM-A2, MA-1305, MA-326, MA-501, MA-502
    - In [automation-schedule-triggers-13.md](automation-schedule-triggers-13.md): TO-07, SL-11, TO-32, CS-15, PD-16, PM-27
    - In [cli-commands-3.md](cli-commands-3.md): WM-01, WE-112, WE-115, WE-118, WE-119, WE-Q13, WE-Q14, WM-05, WM-46
    - In [automation-schedule-triggers-12.md](automation-schedule-triggers-12.md): WM-02, MA-508, WM-08, WM-31, WM-38, WM-37, WM-39, NW-A3, MA-514, NW-25
    - In [automation-schedule-triggers-5.md](automation-schedule-triggers-5.md): AS-2904, AS-2924, AS-2925, MA-519, MA-520, WE-10, WE-13, WE-15, WE-5, WE-87, WE-Q1, AS-2922
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): CM-08, MA-511, MA-513, MA-537, PM-15, SL-03, WE-Q9, WM-20, WM-21, WM-26, SL-33, PM-31
    - In [app-control-9.md](app-control-9.md): CM-12, CM-15, MA-509, TO-41, WE-14, WM-23, WM-43, WM-52, AM-11, TO-A2, MA-325, MA-515, MA-525, AS-311
    - In [app-control-11.md](app-control-11.md): CM-14, WR-Q3, SET-01, SS-33
    - In [app-control-7.md](app-control-7.md): MA-1306, MA-Q18, HI-61
    - In [automation-schedule-triggers-14.md](automation-schedule-triggers-14.md): MA-1308, WE-26, RD-324, RD-521, RD-721, RD-1243
    - In [workflow-editor-9.md](workflow-editor-9.md): MA-503, MA-504, MA-505, MA-506, MA-507, MA-522, MA-539, MA-540, MA-803, NW-02, NW-A7, PM-29, PM-30, RD-1228, SL-01, SL-13, SL-16
    - In [app-control-8.md](app-control-8.md): MA-512, TO-50, TO-51, TO-A1, WM-34, SL-27, HI-05
    - In [cli-commands-10.md](cli-commands-10.md): MA-Q17, WM-28, GC-04, RD-136
    - In [automation-schedule-triggers-15.md](automation-schedule-triggers-15.md): MA-Q2, NW-03, PM-20, WI-02, CS-14, RD-306, RD-404
    - In [cli-commands-5.md](cli-commands-5.md): NW-06, WM-50, AS-7003, AS-7002, RD-135
    - In [workflow-editor-10.md](workflow-editor-10.md): SL-25, SL-26, SL-28, SL-30, SL-34, SL-36, SL-39, SL-41, WE-110, WE-111, WE-113, WE-114, WE-116, WE-117, WE-17, WE-20, WE-3, WE-50, WE-51, WE-52, WE-53, WE-54, WE-55, WE-56, WE-57, WE-58, WE-59, WE-60, WE-61, WE-62, WE-63
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): WE-11, WE-12, WE-16, WE-19, WE-4, WE-6, WE-97, WM-04
    - In [automation-schedule-triggers-8.md](automation-schedule-triggers-8.md): WE-18, WE-84, WE-95, WE-G4, WE-Q3, WE-Q4, AS-2914, AS-2923, AS-7015
    - In [automation-schedule-triggers-11.md](automation-schedule-triggers-11.md): WE-25, WE-27
    - In [workflow-editor-11.md](workflow-editor-11.md): WE-64, WE-65, WE-66, WE-67, WE-68, WE-69, WE-70, WE-71, WE-80, WE-81, WE-82, WE-83, WE-85, WE-86, WE-90, WE-91, WE-92, WE-93, WE-94, WE-96, WE-98, WE-D1, WE-D2, WE-D3, WE-D4, WE-D6, WE-D7, WE-D8, WE-G1, WE-G2, WE-G3, WE-G7, WE-Q10, WE-Q15, WE-Q16, WE-Q17, WE-Q18
    - In [workflow-editor-12.md](workflow-editor-12.md): WE-Q2, WE-Q5, WE-Q6, WE-Q7, WM-06, WM-09, WM-10, WM-24, WM-25, WM-40, WM-42, WM-44, WM-45, WM-48, WM-49, WM-53, WM-54, WM-A1, WM-A14, WM-A2, WM-A3, WM-A4, WM-A5, WM-A6, WM-A7, CM-13, CM-A1, CM-A4, CS-13, CM-20, AM-09, AM-10, TO-02, TO-06, TO-A6, NW-04
    - In [app-control-4.md](app-control-4.md): WM-07, WM-41, WM-47, CM-03, CM-11, NW-22, MA-1024, AS-2920, AS-2921
    - In [app-control-3.md](app-control-3.md): WM-22, WM-35, WM-A11, TO-09, WM-70, PM-12, PM-A2, TO-11
    - In [cli-commands-7.md](cli-commands-7.md): CM-02, HA-03
    - In [app-control-5.md](app-control-5.md): TO-08, AS-7010, AS-7009, AS-7011, WR-65
    - In [workflow-editor-13.md](workflow-editor-13.md): NW-05, NW-40, NW-A4, NW-A5, SP-05, SP-07, SP-09, SP-10, SP-12, SP-13, SP-14, SP-17, SP-A6, SL-02, SL-17, SL-19, SL-21, SL-24, SL-29, SL-31, SL-32, GC-03, GC-15, GC-17, GC-22, GC-24, HA-11
    - In [automation-schedule-triggers-16.md](automation-schedule-triggers-16.md): NW-24, NW-43, NW-11, RD-1226, AS-7023, RD-1501, RD-1511, RD-1737, RD-1741, RD-1219, RD-1220, RD-1222, RD-1223, RD-1225
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): SP-A2, AS-2907, RD-2104, LP-234, AS-7008, MA-328, WR-79
    - In [cli-commands-8.md](cli-commands-8.md): GC-06, GC-13, GC-14, GC-19, PM-04, PM-21
    - In [workflow-editor-14.md](workflow-editor-14.md): HA-27, HA-28, HA-29, HA-30, HA-31, HA-32, HI-04, HI-50, HI-51, HI-52, HI-54, HC-12, HT-1201, MA-306, MA-332, MA-613, MA-732, MA-742, MA-1010, MA-1011, MA-1012
    - In [workflow-editor-15.md](workflow-editor-15.md): MA-1016, MA-1032, MA-1106, MA-1131, PF-15, PH-03, PH-04, PM-10, PM-32, PO-43, SET-06, WI-01, WI-03, WI-04, WI-07, WI-10, WR-60, WR-72, WR-76, WR-77, WR-78, WR-82, WR-D6, WR-D7, LP-284, GC-25
    - In [cli-commands-4.md](cli-commands-4.md): SS-58, RD-516, RD-519, RD-520, RD-522, RD-552, RD-555, RD-556, RD-562, RD-563, RD-515
    - In [workflow-editor-16.md](workflow-editor-16.md): SP-19, DL-11, MA-1009, MA-521, WI-05, WI-11, TO-04, TO-05, MA-516, MA-Q3, DL-10, DL-13, SL-22, SS-23, SL-04, GC-05, GC-A3, PO-31, PO-45, LP-278, MA-610, WR-64, RD-1251, RD-1252, RD-1253, RD-1254, RD-1256, RD-1257, RD-325, RD-326, RD-328, RD-329, RD-330
    - In [app-control-10.md](app-control-10.md): RD-327, AS-7014, RD-1641, RD-1239, RD-1308
    - In [workflow-editor-17.md](workflow-editor-17.md): RD-331, RD-334, RD-401, RD-523, RD-553, RD-554, RD-640, RD-641, RD-711, RD-720, RD-722, RD-723, RD-724, RD-725, RD-726, RD-837, RD-840, RD-841, RD-842, RD-843, RD-845, RD-846, RD-847, RD-848, RD-851, RD-910, RD-911, RD-912, RD-913, RD-927, RD-1227, RD-1229, RD-1230, RD-1231, RD-1232, RD-1233, RD-1234, RD-1235, RD-1236, RD-1237, RD-1238, RD-1242, RD-1244, RD-1245, RD-1246, RD-1247
    - In [workflow-editor-18.md](workflow-editor-18.md): RD-1311, RD-1312, RD-1314, RD-1315, RD-1316, RD-1317, RD-1440, RD-1441, RD-1513, RD-1519, RD-1632, RD-1643, RD-1822, RD-1823, RD-1824, RD-1825, RD-1826, RD-1827, RD-1849, AS-7013, AS-7018, AS-7016, AS-7019, AS-7004, AS-7022, AS-7021, AS-7005, AS-7001, AS-7020, AS-7024, AS-7006, AS-7012, RD-935, RD-936, RD-615
    - In [app-control-12.md](app-control-12.md): AS-7007
    - In [workflow-editor-19.md](workflow-editor-19.md): RD-649, RD-650, RD-651, RD-652, RD-653, RD-814, RD-822, RD-832, RD-833, RD-834, RD-849, RD-850, RD-921, RD-109, RD-114, RD-115, RD-125, RD-131, RD-204, RD-206, RD-207, RD-223, RD-225, RD-227, RD-302, RD-303, RD-307, RD-309, RD-311, RD-318, RD-319, RD-320, RD-322, RD-402, RD-405, RD-406, RD-410, RD-411, RD-512, RD-514, RD-526, RD-527, RD-528, RD-538, RD-1932
    - In [cli-commands-11.md](cli-commands-11.md): RD-532, RD-535, AS-3804
    - In [workflow-editor-20.md](workflow-editor-20.md): RD-1941, RD-2017, RD-2024, RD-1503, RD-1505, RD-1507, RD-1514, RD-1515, RD-1516, RD-1517, RD-1518, RD-1520, RD-1521, RD-1522, RD-1601, RD-1604, RD-1605, RD-1606, RD-1607, RD-1608, RD-1609, RD-1610, RD-1611, RD-1612, RD-1613, RD-1614, RD-1615, RD-1618, RD-1619, RD-1620, RD-1621, RD-1622, RD-1623, RD-1624, RD-1625, RD-1626, RD-1627, RD-1628, RD-1629, RD-1630, RD-1631, RD-1633, RD-1635, RD-1636, RD-1638, RD-1639, RD-1640, RD-1642, RD-1703, RD-1708, RD-1710, RD-1715
    - In [workflow-editor-21.md](workflow-editor-21.md): RD-1718, RD-1719, RD-1728, RD-1729, RD-1731, RD-1732, RD-1734, RD-1735, RD-1744, RD-1752, RD-1753, RD-1754, RD-1755, RD-1756, RD-1804, RD-1806, RD-1810, RD-1813, RD-1836, RD-1839, RD-1840, RD-1841, RD-1842, RD-1843, RD-1844, RD-1845, RD-1846, RD-1847, RD-1848, RD-1221, RD-1301, RD-1302, RD-1303, RD-1304, RD-1305, RD-1306, RD-1307, RD-1309, RD-1310, RD-1313, RD-1319, RD-1405, RD-1406, RD-1415, RD-1416, RD-1417, RD-1418, RD-1421, RD-1425, RD-1439, RD-1442, RD-1443
    - In [workflow-editor-22.md](workflow-editor-22.md): RD-1444, AS-7601, SP-WT-94, SP-HA-254, AS-7708, HT-1104, DL-03, SP-TH-85, NW-41, SL-38, SL-40, WR-63, WR-74, WR-75, AS-7107, WR-G10, MA-611, PF-04, MA-305, AS-7701, MA-308, LP-160
    - In [cli-commands-12.md](cli-commands-12.md): AS-7603
    - In [deletion-engine.md](deletion-engine.md): RD-1717, RD-1749, AS-7503
    - In [workflow-editor-23.md](workflow-editor-23.md): MD-04, MD-09
<!-- prettier-ignore-end -->
<!-- decisions:end -->
