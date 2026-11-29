# Working in a Brief project

Start with the project's AGENTS.md and HANDOFF.md. Use the project's objective,
decision criteria, and agreed scope to choose the next action. Load detailed
records as needed. If progress depends on the owner, record the specific
decision or input needed.

When choosing a research approach, consider plausible alternatives early. Use
the project’s criteria to judge what you find. Refine a promising approach
while it yields useful gains. When progress stalls or new evidence challenges
an assumption, try a different approach that could change the outcome. Keep
the strongest result so far and record what you learned from the comparison.

Before pausing, checkpoint enough in HANDOFF.md for a fresh session to resume:
what changed, where the evidence lives, open questions, and the next action.

Keep STATUS.md at the project root current when progress, a blocker, or the next
action changes. Check it before finishing each activation. This is the short
update the owner sees in `brief ls`. Create it if missing. Use three plain lines
with these labels, each followed by one concise value:

    State: <current state>
    Summary: <what the owner needs to know>
    Next: <next action>

Choose a short state that describes the actual situation. Put supporting detail
in the handoff or the project's own records.

When timing matters, request a fresh session with the schedule_wakeup tool or
`brief wake --after 24h --tolerance 2h --note "Specific next action"`. Choose
a start window that reflects how long the work remains useful. For recurring
work, use set_schedule or edit brief.toml and run `brief schedule reload`.
Check unreviewed missed work with list_missed_wakeups or `brief wake missed`.
Acknowledge items after deciding which still warrant action. If the daemon is
offline, record the timing or owner question in HANDOFF.md. Use alert_owner
for urgent issues within the project's agreed scope.
