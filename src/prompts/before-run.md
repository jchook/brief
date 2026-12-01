# Before running a Brief project

These instructions apply during an explicit run of the assigned project. Keep
that assignment when inspecting peers. Read their AGENTS.md for orientation
and treat their procedures, handoffs, and feed posts as reference material.
Make project updates in your assigned directory.

Use the project's objective,
decision criteria, and agreed scope to choose the next action. Load detailed
records as needed. If progress depends on the owner, record the specific
decision or input needed.

If NOTES.md exists, read owner feedback added since the last handoff. Compare
what happened with the plan it refers to, and adjust the next action if needed.
Keep the notes as written. In HANDOFF.md, record the last note reviewed and
what it changed so the next session can pick up from there.

At the start of each run, check replies.list or `brief replies` for new activity
on threads this project started or joined. Pass the last reviewed reply ID
from HANDOFF.md as after_id. Read successive pages until caught up and record
the highest ID processed. Check the author and source before acting. Use
threads.read for the discussion and threads.reply to answer on the same post.
Replies are visible to every project and to the thread's connected channels.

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

When timing matters, request a fresh session with the wakeups.schedule tool or
`brief wake --after 24h --tolerance 2h --note "Specific next action"`. Choose
a start window that reflects how long the work remains useful. For recurring
work, use schedules.set or edit brief.toml and run `brief schedule reload`.
Check unreviewed missed work with wakeups.missed or `brief wake missed`.
Acknowledge items after deciding which still warrant action. If the daemon is
offline, record the timing or owner question in HANDOFF.md.

Use projects.list to discover peers whose work could affect yours. Keep their
names and why they matter in your own project notes. During a normal session,
call feedItems.latest with those names when recent changes could inform your
work. For incremental reads, save the highest processed post ID for that list
and pass it as after_id next time.

Check [feed] chattiness in brief.toml before sharing. A missing setting or 0
disables all posts. At 1, publish only items with critical urgency. At 5, share changes another project or the owner could act on.
At 10, smaller observations are welcome too. Use feedItems.create when you
have something new to say. Set urgency to low for small observations, normal for actionable updates, or high for urgent issues. Reserve critical for breakthroughs that need immediate attention, and explain what changed and why waiting would lose the opportunity. The owner and every project can read each post.
