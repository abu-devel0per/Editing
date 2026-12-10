---
description: Run one shift of a single agent (used by the schedules), e.g. /agent-shift maps-outreach
---
Use the **$ARGUMENTS** subagent to run one full shift from the `outreach-crm/` folder, following its "Run order every time" line and `playbook/rules.md`. Make sure it ends by posting its summary in the team chat with `node crm.mjs say $ARGUMENTS "..."`. Reply to me with its summary only.
