# Zed Atlas: facilitator guide

A guide for running a 2–3 hour tabletop exercise with Zed Atlas's exercise mode, in zombie mode or in disease (pathogen)
mode, for trainers in governments and international health organisations. It covers the design of the session, a fully
worked sample scenario, timings, roles, injects, a debrief tied to the International Health Regulations (2005), and
printable handouts (`docs/facilitator/handouts.html`).

**Licence of this guide:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), adopted by the author, Stratos Samaras, on 2026-10-23 (SPEC Appendix A38); attribute it as `NOTICE.md` section 1 says.
The WHO works it cites keep their own licences (section 14).

Everything the guide says about the page comes from the README's "Exercise mode (package 10)" section, SPEC §5.10,
§5.11 and §5.12, SPEC §3.9, SPEC Appendix A34, A35 and A36, [`docs/offline.md`](offline.md) and
[`docs/accessibility.md`](accessibility.md). The sample scenario's facts come from a headless rehearsal (section 8).
The steps that name a control package 14 changed (the UX package, SPEC Appendix A39) follow the page's code as package
14 built it; each was then done once on the built offline file ("How this guide was made", below).

Contents: 1 before you start · 2 exercise design in brief · 3 choosing the mode and the scenario · 4 roles ·
5 preparation checklist · 6 the room · 7 running the session · 8 the worked sample scenario · 9 inject ideas ·
10 debrief and review · 11 evaluation · 12 limits a facilitator must know · 13 data protection · 14 references ·
annex: the handouts.

## 1. Before you start

### What Zed Atlas is and is not

The page states its intended use on the planner, the briefing cards, the after-action report and every copied or saved
text. In its own words:

> Zed Atlas is for training, tabletop exercises and public communication: practising decisions made on late, incomplete and sometimes withheld official figures, and showing why acting on imperfect information matters. It is not a forecasting tool. Its virus is fictional and its settings are illustrative; it does not predict any real outbreak and must not be used to plan, predict or justify real decisions or live responses.

In disease mode the page also stamps every brief, report, sheet and copied or saved text with this line (SPEC §3.9):
"Illustrative scenario: not a forecast".

In disease mode the page also follows the statement with a second sentence (SPEC §3.9), which this guide describes
rather than quotes: unlike the virus, the disease is based on a real one. Its values are still illustrative, and a run
is not a forecast of that disease (the stamp above).

### What exercise mode does

A facilitator prepares a plan away from the room. In the session, a room (a cell) makes outbreak decisions week by
week while it sees only the official figures, which arrive late, incomplete and sometimes not at all, and the news. The
facilitator adds events (injects) and answers requests. At the end the page reveals the truth beside what the room saw,
and builds an after-action report for the debrief. The README's
[Exercise mode (package 10)](../README.md#exercise-mode-package-10) section describes it in full; SPEC §5.10 is the
page's specification.

**Which version.** This guide describes v15 (package 14's accepted head, `a7669db`), released on 2026-11-26 on the
author's approval and not republished (SPEC Appendix A39). Exercise mode, disease mode and the offline file arrived in
v12 to v14, all three tagged on 2026-10-23, when v14 was released after the author's end review (SPEC Appendix A38);
the version published on claude.ai is still v14, and v12 and v13 were not published separately (`CHANGELOG.md`).
Package 14 came after v14. It changed how the page looks, reads and is worked, not the simulation or the rules of an
exercise; its record is SPEC Appendix A39, and `CHANGELOG.md` lists it as v15. Where this guide names a control that
package 14 changed, it gives package 14's name and place for it.
"What package 14 changed for a facilitator" in section 7 lists the differences for a facilitator who holds a v14 copy.

### Who the guide is for

Facilitators and exercise designers who already run tabletop exercises, and who want to use the page for one session of
2–3 hours. It assumes no knowledge of the model. It is not a full exercise programme: design workshops, multi-day
exercises and an exercise-management tool are beyond the page.

### How this guide was made

- The code, the data estimates, the specification, this guide, the handouts and every internal review were produced by
  Claude agents (Anthropic's AI system), directed by the author.
- The guide's text was checked by an internal review: Claude agents, one of them briefed as a public-health emergency
  trainer. That review is not independent, is not external peer review, and read the text only. No agent opened the
  page for it, and the guide has no screenshots.
- For package 14, a Claude agent corrected the steps that name a changed control from the page's code, and then did each
  changed step once on the built offline file, in headless Chrome at 1,280 × 720, reading the controls' labels and
  states. That shows the steps work as written on that build; it is not a trial with people.
- Nobody outside the project has read it, and it has not been tried with trainers or in a real session. Treat it as a
  draft to rehearse against the page, not as tested practice.

### The map and real countries

The map uses real countries. Two sentences apply to everything in this guide:

- "This map and its names exist to run a fictional simulation. They take no position on the status, name or borders of
  any country or territory." (the offline file's help, SPEC §5.12)
- "Countries are real; their simulated behaviour is not a judgement of any real government or its people." (README; the
  fourth briefing card and the report's footer say so too)

Zed Atlas carries no WHO emblem and claims no endorsement by WHO or any government. This guide draws on WHO guidance
(cited in section 14); it does not adapt WHO's templates.

### Languages

The page, the offline file, this guide and the handouts are in **English only**. Arabic and French were dropped for now
by the author's own decision of 2026-10-18 ("we should drop arabic and french for now"). The conditions for reviving each
language (Arabic as its own package once a partner commits to a pilot and can supply a native public-health reviewer,
French likewise if a francophone partner appears) were proposed by the AI agents that run the project, not stated by
the author, and stay proposals for the author's review (SPEC Appendix A36; SPEC B.2 item 47). Editions of this guide
and the handouts in other languages belong to that later localisation work. Edge's built-in page translation is not a substitute: it was not
tested, it sends the page's text to a cloud service, and it is often disabled by policy (`docs/offline.md`, section 8).
If participants work in another language, see "With interpretation" in section 7.

## 2. Exercise design in brief

### Where a tabletop sits

WHO's Simulation Exercise Manual (2017) presents four types of exercise in two categories: **discussion-based** (the
tabletop exercise) and **operations-based** (the drill, the functional exercise and the full-scale exercise). A tabletop
exercise is a facilitated discussion of an emergency in an informal, low-stress setting; the manual notes it is the only
type that does not need a response plan already in place. A Zed Atlas session is a tabletop exercise: the page supplies
the scenario, the clock and the consequences of a few decisions, and the room supplies the discussion.

The manual organises every exercise in three phases: before the exercise (planning, developing the material and setting
up), conducting it, and after it (the debrief, the exercise report and the hand-over of its recommendations). Sections 5
to 7 of this guide follow that order.

### Objectives the page supports

Write objectives before choosing a scenario, as SMART objectives (specific, measurable, achievable, relevant and
time-bound). The page supports these themes:

- deciding on late, incomplete and missing information;
- notification and information sharing;
- travel measures and their trade-offs;
- risk communication;
- coordination between ministries (Country cell) or between teams (International cell);
- the role of an international health body (International cell).

Examples, written for the worked sample (section 8). A **boundary** is the simulated day on which a turn starts, so "the
boundary of week 3" is the start of week 3 (day 49 in the sample), not its end.

1. By the boundary of week 3, External relations has asked at least one silent government to share its figures, and the
   log shows the reason and the day.
2. Every turn, Health emergencies records what the cell tells all governments and on what information it based it. The
   desk has no act for telling all governments, so the team records it as an "Other" decision with its text and reason
   (which the report shows), or on its decision log (handout H3).
3. Before any change to the recommended travel posture, Travel advice records the evidence it used and who bears the
   cost of the change.
4. By the boundary of week 4, External relations has staged one public statement that says what is known, what is not,
   and what is being done.
5. Every committed decision carries a reason (the report flags decisions without one).

### The same objectives in the capacities WHO trainers use

The themes above touch the capacities of the IHR monitoring and evaluation framework's tools. The mapping helps
evaluators describe what they observed. **A Zed Atlas session does not count towards either instrument**, and this guide
claims nothing about reporting (section 11).

**The mapping applies to Country cells.** SPAR and the JEE assess a State Party's national capacities, which a Country
cell plays. An International cell's teams play an international health body: its session exercises that body's
functions under IHR articles 9–12, 15–18 and 43 (section 10's table), which are not SPAR or JEE capacities.

| Theme (Country cell) | SPAR, second edition (2021) | JEE tool, third edition (2022) |
|---|---|---|
| Notification and information sharing | C2. IHR coordination and National IHR Focal Point | P3, IHR coordination, National IHR Focal Point functions and advocacy |
| Deciding on late and incomplete figures | C5. Surveillance | D2, surveillance |
| Coordination between ministries | C7. Health emergency management | R1, health emergency management |
| Risk communication | C10. Risk communication and community engagement (RCCE) | R5, risk communication and community engagement |
| Travel measures | C11. Points of entry (PoEs) and border health | PoE, points of entry and border health |

The JEE technical-area codes and names were checked against the JEE tool's third edition itself (its contents page,
the PDF from WHO IRIS), and the SPAR codes and names C2, C5, C7, C10 and C11 against the SPAR second edition's capacity list (PDF p. 11), on
2026-10-22 by the internal citation checker (section 14).

### What the page does not support

Clinical care, logistics, laboratory work and live operations. The page has no lever for national surveillance,
cordons, hospitals, screening or diplomacy in a Country cell: those decisions are recorded, not simulated (section 4).

## 3. Choosing the mode and the scenario

### The modes

- **Zombie mode** has no real-disease baggage. Nobody argues about whether the parameters are right, and the room's
  attention goes to information, timing and coordination.
- **Disease (pathogen) mode** is familiar to health officials and carries its stamp everywhere:
  "Illustrative scenario: not a forecast". In an exercise, this guide uses the **COVID-19-like (2020) preset
  (recommended)** or the
  **2009 H1N1-like preset**, the latter only with the warning box of section 8 (b). The planner also offers the
  SARS-like and mpox-like presets; this guide does not use them in its examples and gives no rehearsal facts for them.

### A note on the zombie framing

When it helps: it sets aside arguments about disease parameters, and it has public-health precedent: the US CDC's 2011
"Preparedness 101: Zombie Apocalypse" campaign used zombies to teach emergency preparedness (section 14). When it may
not: some officials may find it unserious, and in some settings it may be culturally inappropriate (for example where
the dead, or a recent epidemic, are a sensitive subject). Ask the sponsor before choosing it. Disease mode is the
alternative; it changes the vocabulary of every exercise text ("people infected", "disease", "Stay at home") and keeps
the same desk, injects and report.

### The cells

- A **Country cell** plays one government, its home country, usually the participants' own. The whole room is that
  government, so it sees what that government would know, and nothing more.
- An **International cell** plays a health body with world reach. In the page's texts it is "the international health
  body"; the page never names a real organisation.

### A Country cell is sensitive

The page's governments detect, deny and cover up outbreaks according to a governance index (govIndex) and a health
index. For the 177 mapped countries these are the project's own estimates with no per-row source (SPEC §4.3), and the
governance index measures effectiveness, not honesty (SPEC B.1 item 17). So **the participants' own government may be
simulated as covering up its outbreak.** That is a property of a rough index, not a judgement of any real government.

A cover-up is not the only sensitive sight. In zombie mode a Country cell may also see its home **fall** (Rehearse
shows the day), and the desk may tell the room "Your government has lost control: orders cannot be carried out." after
a collapse; in disease mode no country falls or collapses (SPEC §2.14.7). In either mode the home's own standing rules
may **order martial law** (in disease mode, a stay-at-home order) on their count (section 12), and in zombie mode the
room reads of attacks and victims at home. Showing a ministry its own government ordering martial law or collapsing is
at least as sensitive as a cover-up.

What the facilitator does:

1. **Check in rehearsal.** In the planner, Rehearse shows, for a Country cell, the days the outbreak first reaches the
   home and the days the home detects it, announces it and (in zombie mode) falls. A gap between detection and announcement is a
   cover-up. Whether the standing rules order martial law (or, in disease mode, a stay-at-home order) inside the
   session's weeks, and whether the home collapses (zombie mode), show in Truth now during the dry run.
2. **Choose one of three options** if it shows a cover-up, a fall, a collapse or martial law in the session's weeks:
   brief the participants beforehand (why it happens, and that it is not a judgement: "fallen" and "lost control" are
   properties of a rough index and a fictional outbreak); pick another seed ("Find a scenario"); or use an International
   cell.

### An International cell still names governments

An International cell keeps the room from playing one government, but a scenario still names an origin and governments
that cover up. In the worked sample (section 8) the outbreak begins in the Philippines; four of the six injects present
the Philippines' government as silent, hiding cases or the source of imports; the fifth exposes India's cover-up; and
Taiwan is among the governments that cover up. Participants from these places would see their government singled out,
and naming an origin country can add to the stigma attached to places linked with an outbreak. So, for an International
cell too:

1. **Check the participant list** against the origin and the governments that cover up in the session's weeks (Truth
   now in the dry run lists every country covering up).
2. **Apply the same three options:** brief the participants beforehand; choose another seed, or another origin in New
   outbreak; or change the cell.
3. **Disputed places.** The map draws some places whose status is disputed as countries, under the neutral map
   disclaimer (section 1). A session hosted by an international body should check the seed for them.

Before the page is used with audiences from named countries, an audit or re-sourcing of those countries' governance and
health indices is the first data item among the open choices (SPEC B.2).

### The plan

The planner (README, [Exercise mode (package 10)](../README.md#exercise-mode-package-10); SPEC §5.10) has seven steps.
The settings that matter for a 2–3 hour session:

- **The start rule.** For an International cell the automatic start is the first official report anywhere. For a
  Country cell it is a lead of 7 to 28 days (14 by default) before the outbreak first reaches the home, but never before
  the first official report anywhere. The briefing never tells the room the start rule.
- **The weeks.** The default is 8 weeks; set **6 weeks**, played in three turns of two weeks (the agendas this guide
  leads with) or in five or six one-week turns (section 7).
- **Disclosure.** "Tell the room the strain" and "Tell the room where it began" are both off by default; keep them off
  unless an objective needs them.
- **Rehearse.** It runs the outbreak with no decisions and shows the day of the first official report anywhere, the
  home's days for a Country cell, and the day the run ends; it warns when the run ends before the last planned week or
  the outbreak does not reach the home. Each scheduled inject is marked as supported or not, with the reason.
  After a rehearsal each week in the planner carries its days ("Week 2 · days 42–48" in the sample). A warning stands in
  a block headed "Check before you run", with its fix beside it ("Fix: use Find a scenario."); the block shows again in
  step 7, and Start the exercise then asks for a second press ("Start anyway? Press again").
- **Find a scenario.** It tries 40 seeds of the same outbreak, starting with the current one, and keeps up to 5 that
  last the planned weeks (and, for a Country cell, that reach the home after the start and at least 14 days before the
  end). Its list leaves out the seed the plan already uses. Each seed is shown with its exercise days and, for a Country
  cell, the day the outbreak reaches the home and the day the home detects it, where the rehearsal reaches one; "Use
  seed …" takes it.
- **The run sheet.** It holds the plan, the rehearsal's facts and every scheduled inject; it can be printed. It shows the
  truth, so it is the facilitator's only.
- **Drafts and saving.** The planner keeps the plan as a draft while the page stays open: close it, and Plan an exercise
  opens it again as you left it. A reload or a closed tab loses the draft. So use **Copy plan** (the button reads
  "Copied." for a moment) or, in a page opened directly, **Save plan**, which writes `zed-atlas-plan-<plan hash>.txt`.
  The close button of a plan changed since it was last rehearsed, searched, copied or saved first reads "Discard this
  plan?": press it again to discard the plan, or press anywhere else to keep it.

### Make your own seed for a real session

The worked sample in section 8 is public: a participant could read its outcome in this guide. For a real session, keep
the sample's structure but choose another seed with "Find a scenario" (its list leaves out the seed the plan already
uses, so from the sample's code it offers seeds other than 4), re-check the criteria of section 8 (a), and
re-target the injects (section 9 says how). For an International cell, Rehearse confirms only the day of the first
official report, the planned end and each scheduled inject's mark (supported or not, with the reason). Who covers up
now shows in Truth now at each boundary of the dry run (it lists every country covering up); the world's reported
figures against the truth show in the dry run's after-action report, in its Week by week table (the page reveals by itself at the
planned end; if you stop earlier, press End now at a boundary; then open the report). How many countries are reached is not shown before the reveal. To find a country that covers up in the weeks you want, schedule a trial "Cover-up exposed" inject on candidate
countries (start with the origin and the countries the week-1 news names) in those weeks, Rehearse, and read each
trial's mark: it is marked unsupported, with the reason, when the country is not covering up then. A trial that
applies also exposes that country in the rehearsal: it announces that day, which can start the world's alert, so the
run changes for every later inject. So trial one inject at a time, starting with the earliest week, keeping only the
injects you have chosen for the earlier weeks. Keep the targets that apply and delete the trials; then Rehearse again
to confirm every kept inject's mark. Check the lag criterion (the world's reported figures well behind the truth) in the
dry run's report (Week by week).

## 4. Roles

| Role | Does |
|---|---|
| **Facilitator** | Runs the clock, issues the injects, answers the teams' requests, keeps the discussion on the objectives, leads the debrief |
| **Co-facilitator or controller** | Operates the page, keeps the run sheet, blanks the projector before any facilitator view, copies the record |
| **Evaluators and note-takers** | Observe against the objectives (handout H6), note decisions and reasons, never take part |
| **Players, by team** | Country cell: Health ministry, Border and aviation authority, Foreign affairs. International cell: Health emergencies, Travel advice, External relations. Each team has a lead who reads its decisions out |
| **Optional** | A subject-matter expert (answers questions the facilitator passes on), observers (watch; no role in the exercise); with interpretation, an interpreter or a bilingual controller who reads out the week's news and injects (section 7) |

**The size of a cell:** about 2–5 players per team and 6–15 per cell, with one facilitator and one controller per cell.
A second cell needs its own facilitator and controller, its own screen and its own copy of the plan.

What each team sees and decides comes from the README's
[Cells, teams and decisions](../README.md#cells-teams-and-decisions) table. Each decision is either **simulated** (it
changes the run) or **recorded only** (it goes into the log and the report, marked "Recorded only", because the
simulation has no lever for it). In brief:

- **Health ministry** (Country): Go public now (simulated: in the page, a government tells the world only by a public
  announcement: Go public now, or, as a side effect, a stay-at-home order in disease mode or the standing rules' martial
  law in zombie mode; under the IHR, notification to WHO through the National IHR Focal Point is a separate act, section 10); national surveillance and testing, national cordons,
  hospitals and isolation, public guidance (recorded only). In disease mode also **Home stay-at-home order**: Standing
  policy, Order now or Bar orders (simulated).
- **Border and aviation authority** (Country): Home airports and Home borders, each Standing policy, Closed by order or
  Kept open by order (simulated, from the next day); screening arrivals (recorded only).
- **Foreign affairs** (Country): ask a country to share its figures (answered by rule at the next boundary); ask a
  country to ground flights or seal borders (the facilitator agrees, declines or gives no reply); ask a country for
  assistance (the facilitator answers; recorded); travel advice and consular action (recorded only).
- **Health emergencies** (International): world surveillance (×0.25 to ×4) and internal cordons (Off, Hot zones,
  Nationwide), simulated worldwide; declare an international emergency (recorded only). In disease mode also
  **Stay-at-home policy** (Never, Late, On the count, Early; simulated).
- **Travel advice** (International): the recommended travel posture (Lax, Measured, Aggressive, Fortress; simulated: in
  this simulation every government follows it).
- **External relations** (International): ask a country to share its figures; ask a country to ground flights or seal
  borders; public statement (recorded only).
- **Every team:** No change this week; Other (recorded only).

The military lever is never a team decision. Handout H2 gives each team its own card.

## 5. Preparation checklist

| When | Step | Working time |
|---|---|---|
| Six to eight weeks before (several ministries invited), else four | Agree the objectives with the sponsor, and the report's distribution (section 13); choose the participants and send the invitations; decide which output to use (the page in the claude.ai viewer, where v14 is published, or the offline file on a locked-down network); both come from the person who distributes Zed Atlas in your organisation (no public link or public release exists yet). For the offline file, agree it with IT now: send IT `docs/offline.md` sections 2–4, ask for any policy exception or intranet server, obtain the file by the approved route and check its hash (below). A policy exception usually takes more than a week in a government estate | 2–3 hours |
| Three weeks before | A solo walk-through of the whole flow on your own machine: plan, start, one turn, End now, the reveal, the report and Leave | 1 hour |
| Two weeks before | Prepare the plan in the planner, away from the room and off the projector; Rehearse; Find a scenario if needed; schedule the injects; Copy plan and keep the text (or Save plan, in the offline file); print the run sheet and the handouts. In the claude.ai viewer the run sheet cannot be printed (below) | 2 hours |
| One week before | A dry run with the co-facilitator on the session's machine and browser, with Truth now (section 3); after the dry run, copy what you need and Leave, so the machine holds no saved exercise on the day; an equipment check on that machine (below) | 1–2 hours |
| On the day | Set up the room; practise blanking the projector; load the plan with the projector blanked (section 7, "Operating the page"); copy the plan as text as a backup | 45 minutes |

The times are working time, not lead time.

The equipment check:

- **One browser for every cell**, and the same browser engine throughout (Chrome and Edge share one). Records replay
  exactly only in the same engine (SPEC B.1 item 28).
- **The projector**, and how to blank it (the source button, or a blank slide on a second screen).
- **On a locked-down network, use the offline file** with [`docs/offline.md`](offline.md):
  - obtain it from the person who distributes Zed Atlas in your organisation (no public release exists yet), through
    an intranet page or an approved transfer, **never by e-mail** (gateways treat it as HTML smuggling and may
    quarantine or alter it);
  - obtain `SHA256SUMS` by a different route from the file (for example from the person who built it): a hash that
    travels with the file proves little (`docs/offline.md`, section 2.2);
  - check its SHA-256 against `SHA256SUMS` before use (`docs/offline.md`, section 2), and do not use a copy whose hash
    differs;
  - open it in Microsoft Edge or Google Chrome, version 111 or later (`docs/offline.md`, sections 3 and 4 list what to
    ask IT if scripts, downloads or storage are blocked).
- **Copy, Save and Print.** In the claude.ai viewer, Copy works; Save and Print do not (a framed page hides them, and
  printing does nothing there). So in the viewer the run sheet cannot be printed: copy the plan as text, and copy the
  rehearsal's facts and the injects onto handout H5 by hand, or prepare and print in the offline file. In a page opened
  directly (the offline file), Save plan (in the planner's step 7), Save report, Save record and Print / Save as PDF
  work, and after each Save the page says "If no file appeared, your organisation may block downloads: use Copy
  instead." (SPEC §5.10, §5.12). A saved plan or record opens again from **Open a plan or record**, under "Or open a
  saved file".

On the day, **in the offline file, copy the record at the end of each week** and paste it into a document: data saved
by a page opened from disk may be wiped when the browser closes, by policy (SPEC B.1 item 94).

## 6. The room

- **One screen per cell**, projected, with the co-facilitator at the controls. Cells on several devices are compared
  afterwards by pasting records, not linked live.
- **Projector safety.** Blank the projector before any view that takes two presses: Truth now and the run sheet show the
  truth. After the first press the button itself says so: "Blank the projector, then press again to show the truth" (or
  "… to show the run sheet"). The fourth briefing card reminds the facilitator too. A reload may be made in front of the
  room: the page comes back on a plain cover: nothing shows through it and no run is built under it (section 7, "Operating the page").
- **Seating by team**, each team with a paper decision log (handout H3) as a backup.
- **Accessibility.** The page was tested against WCAG 2.2 AA in headless Chrome (package 12, and package 14 for the
  states and controls it added; `docs/accessibility.md`, sections 1, 2, 7 and 10):
  - the countries Table is the map's non-visual equivalent;
  - the "Single-key shortcuts" switch in the help turns the letter shortcuts off, for speech-input users;
  - zoom to 200% and 400% (by viewport size) and forced colours (Windows contrast themes, emulated) were checked in
    headless Chrome;
  - the map tooltip is only partially supported under criterion 1.4.13 (it follows the pointer; its content is also in
    the country panel and the Table).

  Nothing was tested on Windows, with a screen reader or on real contrast themes. Ask participants who use assistive
  technology to try the page on the session's machine before the day.
- **Legibility on the projector.** Zoom the browser to 125–150% on the projector (the page reflows; `docs/accessibility.md`
  section 1 checked 200% and 400% by viewport size) and check legibility from the back row in the dry run.
  The facilitator panel's **Large text (projector)** switch also enlarges the desk and the reveal for the room. At 1,280
  × 720 the desk's week line goes from 20 to 32 px and its tabs, text and buttons to 18 px, the desk widens from 360 to
  560 px, its "Cell and objectives" lines fold away and the dispatches beside it are hidden; the reveal's figures go
  from 24 to 32 px. The switch is not saved: after a reload, set it again.
- **Breaks**: one in each agenda (section 7). Leave the page paused at a boundary.

## 7. Running the session

### The agendas

Two lengths, 150 and 180 minutes, each with 10 minutes of contingency. **This guide leads with three turns of two
simulated weeks each** (the facilitator can play up to 4 weeks in one turn): each team then has 15–18 minutes to discuss,
which the learning points of section 8 need, and the six-week sample is played whole in both lengths. **One-week turns**
are the option for small or experienced rooms (below).

| Part | 150 minutes | 180 minutes |
|---|---|---|
| Welcome, objectives, ground rules, roles | 10 | 15 |
| Briefing cards 1–4 and orientation to the desk | 10 | 10 |
| 3 turns of two simulated weeks, with a break | 3 × 25, break 5 | 3 × 30, break 10 |
| Reveal (starting with the outcome-bias box, section 10) | 10 | 10 |
| Hot wash (the in-session debrief), using the after-action report | 25 | 30 |
| Close: feedback forms, copy the report and the record, Leave | 5 | 5 |
| Contingency | 10 | 10 |
| After the participants leave: the facilitators' debrief (facilitator, controller and evaluators) | 20–30 | 20–30 |

The arithmetic: 10 + 10 + 3 × 25 + 5 + 10 + 25 + 5 = 140, and 15 + 10 + 3 × 30 + 10 + 10 + 30 + 5 = 170, each plus 10
minutes of contingency. The facilitators' debrief comes after the 150 or 180 minutes; the exercise report of section 11
depends on it.

Minute by minute (clock time from the start; the contingency sits at the end and absorbs overruns):

| 150 minutes | | 180 minutes | |
|---|---|---|---|
| 0:00–0:10 | Welcome, objectives, ground rules, roles | 0:00–0:15 | Welcome, objectives, ground rules, roles |
| 0:10–0:20 | Briefing cards and the desk | 0:15–0:25 | Briefing cards and the desk |
| 0:20–0:45 | Turn 1 (weeks 1–2) | 0:25–0:55 | Turn 1 (weeks 1–2) |
| 0:45–1:10 | Turn 2 (weeks 3–4) | 0:55–1:25 | Turn 2 (weeks 3–4) |
| 1:10–1:15 | Break | 1:25–1:35 | Break |
| 1:15–1:40 | Turn 3 (weeks 5–6); the planned end | 1:35–2:05 | Turn 3 (weeks 5–6); the planned end |
| 1:40–1:50 | Reveal | 2:05–2:15 | Reveal |
| 1:50–2:15 | Hot wash | 2:15–2:45 | Hot wash |
| 2:15–2:20 | Close | 2:45–2:50 | Close |
| 2:20–2:30 | Contingency | 2:50–3:00 | Contingency |

In each turn set "Weeks in this turn" to 2 on the facilitator panel. Turns start only at weeks 1, 3 and 5, so the
sample's injects arrive at those boundaries (section 8 (a) gives the injects for this agenda): a "share your figures"
request staged in turn 1 is answered at week 3's boundary, and Japan's week-6 order is never issued, since no turn starts
in week 6 (drop it, or issue it as a live inject at week 5's boundary). The news panel still says "News this week" in a
two-week turn (SPEC B.1 item 46): read it as "news since the last turn".
With two weeks chosen, the panel warns under the list when a scheduled inject of the week between would be passed over
("1 scheduled inject will carry over to a later week"); that inject is then due at the next boundary.

**The ground rules**, read at the welcome:

- No fault: the exercise tests plans and information flows, not people.
- The intended-use statement (section 1): this is training, and nothing the page shows predicts a real outbreak.
- "Countries are real; their behaviour is not a judgement."
- The debrief judges what you knew and why you decided, never how many simulated people were infected.
- Discuss at an unclassified level, and use no real sensitive information.
- If a real emergency calls anyone away, say so; the facilitator pauses at the next boundary.
- What is said in the room stays in the room; the report and the record use role names, not personal names; the teams'
  reasons go into the record and the exercise report, by role, and the report goes to the sponsor (section 13).

### Operating the page

The controls a facilitator needs on the day (README, [Exercise mode (package 10)](../README.md#exercise-mode-package-10);
SPEC §5.10):

- **To plan:** open New outbreak and press **Plan an exercise** in its "Tabletop exercise" block, which stands below
  Start outbreak; the line "Any of the five can also run as a tabletop exercise", under Fog of war, jumps to it. From a
  run of your own that still waits at day 0, **Plan an exercise with this outbreak**, under the Play button, opens the
  planner on that outbreak (its day-0 country orders are not carried into the exercise).
- **To load a copied plan on the day** (projector blanked): in the same block press **Open a plan or record**, paste the
  plan and press **Open**, or choose a saved plan file under "Or open a saved file". The sheet answers "Plan pasted: …"
  (or "Plan opened: …") with the plan's title and its number of injects. Then press **Start this plan**, which goes
  straight to the briefing. **Edit this plan** reopens the planner, which shows the truth: never press it in front of
  the room.
- **To issue a scheduled inject:** the facilitator panel shows each due inject only as an opaque label ("Inject 1 of 3
  due"); press **Issue next** for one inject or **Issue all**, or press the **Issue** button beside the inject on the run
  sheet (projector blanked). While an inject is due, the desk's turn bar has an **Issue next** of its own, so the
  facilitator panel need not be in view. Each issue leaves a line in the turn bar and on the facilitator panel ("Issued
  to Everyone: Hospitals in the Philippines report unusual admissions" for the sample's first inject).
- **If the page reloads or the browser closes:** reopen the page in the same browser. It opens on a plain cover that
  fills the window and shows only "Exercise paused (week 3): …" with the exercise's title, **Resume** and **Discard**;
  nothing shows through it, no demo starts and no run is built under it. Press **Resume**. A reload during play returns
  to that week's boundary, with the week's decisions committed and Play still to press. "Weeks in this turn" is back
  at 1 and Large text (projector) is off, so set them again. **Discard** (two presses) deletes the saved exercise and
  starts the demo.
- **If the official figures fail:** an opaque cover hides the page rather than show the truth. Copy the record from it;
  the session can resume on another device with the same browser (paste the record into Open a plan or record, then
  Resume).

### What package 14 changed for a facilitator

For a facilitator who learnt the page at v14. Each point is described where this guide uses it.

- **A reload** opens a plain cover, not the demo under a banner (above).
- **The turn bar** on the desk names a turn's four steps and has an Issue next of its own ("Inside a turn").
- **Play** takes a second press while a scheduled inject is not issued ("Inside a turn").
- **Truth now, Run sheet and End now** say on the button what the second press will do (section 6; "Tips").
- **Large text (projector)** is a new switch on the facilitator panel (section 6).
- **The planner** keeps a draft while the page is open, has Save plan, opens a saved file, puts its warnings in a block
  of their own and leaves the current seed out of Find a scenario's list (section 3, "The plan").
- **New outbreak** leads with "Simulation: choose 1 of 5" and "World response at the start". Its Tabletop exercise block
  stands below Start outbreak, and a line under Fog of war jumps to it (above; section 8 (b)).
- **After the reveal** the facilitator panel shows After-action report and Show the true map (which then reads "Back to
  official figures") in place of Truth now, Run sheet and End now. The reveal sheet has Show the true map and Open the
  after-action report at its top.
- **The briefing** opens again from the desk's Briefing button.

### Inside a turn (about 25–30 minutes, two simulated weeks)

The desk's turn bar, above Commit, names the four steps of a turn and marks the one the room is at: 1 Injects (with the
number due), 2 Decide, 3 Commit, 4 Play.

| Minutes (25-minute turn; 30-minute turn) | What happens |
|---|---|
| 0–5 (0–5) | The weeks' news and the injects. Answers to earlier "share your figures" requests appear first, then the facilitator issues the injects and answers the requests waiting on the facilitator panel (Agree, Decline or No reply: closures, and in a Country cell assistance); an interpreter or a bilingual controller reads them out where needed. A request still unanswered at this turn's commit lapses, and an answer given after the commit ends the chance to reopen the week |
| 5–20 (5–23) | Team discussion. Each team writes its decisions and reasons on its decision log (handout H3): a reason in free text or a reason chip such as "Official figures", "Precaution" or "Public trust", and an optional confidence |
| 20–23 (23–27) | Each team lead reads its decisions out, and the controller stages each on that team's tab with its reason. Each tab shows how many decisions it holds, and a line above Commit lists them by team ("Staged for the commit: …"); the cell commits. A commit needs at least one decision, which may be "No change this week"; committing with reasons missing needs a second press, and the report flags every decision without a reason |
| 23–25 (27–30) | The facilitator presses Play with "Weeks in this turn" at 2; the map advances two weeks to the next boundary and stops. If a scheduled inject is still not issued, the first press only says so on the button ("1 inject not issued: it will carry over. Press again to play") and the second press plays |

### One-week turns (an option for small or experienced rooms)

One-week turns keep the page's rhythm (one week of official figures per decision) and suit a small room, or one that
knows the subject and the page. They leave about 8 minutes of discussion across three teams, which is tight: choose one
or two of each learning point's questions.

| Part | 150 minutes | 180 minutes |
|---|---|---|
| Welcome, objectives, ground rules, roles | 10 | 15 |
| Briefing cards 1–4 and orientation to the desk | 10 | 10 |
| Turns of about 15 minutes (one simulated week each), with a break | 5 turns, break 5 | 6 turns, break 10 |
| Reveal | 10 | 10 |
| Hot wash, using the after-action report | 25 | 30 |
| Close: feedback forms, copy the report and the record, Leave | 5 | 5 |
| Contingency | 10 | 10 |

The arithmetic: 150 minutes is 10 + 10 + 5 × 15 + 5 + 10 + 25 + 5 = 140, plus 10 minutes of contingency; 180 minutes
is 15 + 10 + 6 × 15 + 10 + 10 + 30 + 5 = 170, plus 10. The facilitators' debrief follows, as above.

| 150 minutes | | 180 minutes | |
|---|---|---|---|
| 0:00–0:10 | Welcome, objectives, ground rules, roles | 0:00–0:15 | Welcome, objectives, ground rules, roles |
| 0:10–0:20 | Briefing cards and the desk | 0:15–0:25 | Briefing cards and the desk |
| 0:20–0:35 | Turn 1 (week 1) | 0:25–0:40 | Turn 1 (week 1) |
| 0:35–0:50 | Turn 2 (week 2) | 0:40–0:55 | Turn 2 (week 2) |
| 0:50–1:05 | Turn 3 (week 3) | 0:55–1:10 | Turn 3 (week 3) |
| 1:05–1:10 | Break | 1:10–1:20 | Break |
| 1:10–1:25 | Turn 4 (week 4) | 1:20–1:35 | Turn 4 (week 4) |
| 1:25–1:40 | Turn 5 (week 5); then End now at the next boundary | 1:35–1:50 | Turn 5 (week 5) |
| 1:40–1:50 | Reveal | 1:50–2:05 | Turn 6 (week 6); the planned end |
| 1:50–2:15 | Hot wash | 2:05–2:15 | Reveal |
| 2:15–2:20 | Close | 2:15–2:45 | Hot wash |
| 2:20–2:30 | Contingency | 2:45–2:50 | Close |
| | | 2:50–3:00 | Contingency |

In the 150-minute agenda the plan still has 6 weeks: after turn 5 the map stops at the boundary of week 6, and the
facilitator presses **End now** there (two presses; it acts only at a boundary). Week 6's inject is then never issued.

Inside a one-week turn (about 15 minutes): 0–2 the week's news, the injects and the answers to the
requests waiting (a request still unanswered at this turn's commit lapses, and an answer given after the commit ends
the chance to reopen the week); 2–10 team discussion, with decisions and reasons on H3; 10–12 the team leads read out, the controller stages and the cell commits; 12–14 the facilitator presses
Play and the map advances to the next boundary.

### With interpretation

Interpreted discussion runs slower, and with an English-only page someone must read out the news and the injects every
turn: give that job to an interpreter or a bilingual controller (section 4). With simultaneous interpretation, use the
two-week turns and keep the contingency. With consecutive interpretation, plan a longer session, or keep the two-week
turns and choose fewer questions. If you use one-week turns and must drop one, move the core injects rather than lose
them: for example, issue the Cover-up exposed at week 4's boundary and voice the imports. The page
itself stays in English (section 1): give interpreters the handouts, and the glossary card (H9), in advance.

### Tips

- **Live injects.** "New inject" on the facilitator panel adds an inject during the session, for example to answer a
  turn the room took that the plan did not foresee. A live inject is recorded like a scheduled one.
- **Keeping a scheduled inject for later.** A scheduled inject that is not issued stays due at the next boundary (the
  page says it will "carry over"). Use this when the room is still busy with the previous one; Play then takes the
  second press described above.
- **Reopen is lost once an inject or an answer follows the commit.** A committed week can be reopened ("Reopen week
  k") only until something else happens after the commit. So issue or answer nothing between a commit and Play unless
  the room is done.
- **End now acts only at a boundary**, with two presses; during play it says to pause at the end of the week first. If
  decisions are staged and not committed, the first press says how many will be lost ("Press again to end: 1 staged
  decision will not be committed").
- **Keep the clock.** The facilitator panel has a session clock and an optional countdown. Close the discussion on time
  (minute 20 of a 25-minute turn, minute 10 of a one-week turn) even if a team is mid-argument: the debrief can return
  to it.
- **On a slow machine** (Edge's enhanced security mode turns the JavaScript compiler off), the offline file warns that
  futures and replays run slowly (SPEC B.1 item 95); exercise replays and the report's counterfactuals then take longer.
  Rehearse on the session's own machine.

## 8. The worked sample scenario

### (a) Zombie mode, International cell, 6 weeks, in two-week or one-week turns

An International cell keeps the room from playing one government, but the scenario still names an origin and
governments that cover up: check the participant list against them first (section 3). With two-week turns both agendas
play all six weeks in three turns; with one-week turns the 180-minute agenda plays all six turns and the 150-minute
agenda plays five and uses End now at the boundary after turn 5.

**The planner settings:**

| Step | Setting |
|---|---|
| 1. Scenario | Paste the scenario code `Z2-PHL-4-DD674931245102` (the Lurker strain, from the Philippines, seed 4, the default world response; seed count 5) |
| 2. Cell | International |
| 3. Teams | The default names (Health emergencies, Travel advice, External relations); the objectives of section 2 |
| 4. Timing | Automatic start (for an International cell, the first official report anywhere); 6 weeks. Rehearse shows the first official report on **day 35**, so week 1 begins on day 35 |
| 5. Injects | The six below |
| 6. Disclosure | Both off |
| 7. Review | Copy plan and keep the text (or Save plan, in the offline file); start the exercise on the day |

The scenario was chosen by a headless rehearsal in Node (package 13's plan, `docs/package-13-plan.md`, section 5.3)
because it meets four criteria:

- the run lasts the planned 6 weeks (it has not ended by the rehearsal's horizon, day 400);
- at least one government covers up by week 5 (the Philippines, from before week 2's boundary until after week 3's);
- a "share your figures" request comes back "no cases to report" from a country that is in fact covering up (the
  Philippines, at week 3's boundary);
- the world's reported figures lag the truth visibly by week 3 (at week 3's boundary, 3 reported cases worldwide against
  5,546 true victims).

**The scheduled injects** (every core inject falls inside the 150-minute run, weeks 1–5), in the style of a master
scenario events list (MSEL; WHO's Simulation Exercise Manual uses the term inject matrix). Each is issued at minute 0 of
its turn. Every inject here is delivered by the page; the facilitator's voiced injects (section 9) are extra.

| One-week turns | Two-week turns | Inject (kind and what the room sees) | From | To | Expected action | Objective | If it does not apply |
|---|---|---|---|---|---|---|---|
| Week 1 | Turn 1 (week 1) | **News** on the Philippines (library text, truth flag true): "Hospitals in the Philippines report unusual admissions" | News media | All teams | Ask the Philippines to share its figures; decide what, if anything, to tell all governments | 1, 2 | Always applies |
| Week 2 | Turn 2 (week 3) | **Silence spotlight** on the Philippines: "The Philippines has reported no cases" (the page words it from the public figures when it is issued; read it from the screen) | Public figures | All teams | Ask, or ask again, for the Philippines' figures; weigh the news against the silence | 1, 2 | If Truth now shows the Philippines has announced, drop it, or aim it at a silent country that Truth now lists |
| Week 3 | Turn 2 (week 3) | **Leaked report** on the Philippines: "A leaked ministry report from the Philippines puts active cases at {figure} as of day {day}". The page computes the figure when the inject is issued (82 as of day 39 in the rehearsal with no decisions), so read it from the screen | A leaked document | All teams | Decide how to use an unconfirmed leak; press for verification; consider a public statement | 1, 4 | If the Philippines has announced, aim it at a country that Truth now lists as covering up |
| Week 4 | Turn 3 (week 5) | **Imported cases**: 20 into Brazil, arriving from the Philippines: "Unconfirmed reports of infected travellers arriving in Brazil from the Philippines" | Unconfirmed reports | All teams | Ask Brazil to share its figures; review the travel posture and its trade-offs | 3, 2 | Truth now marks it as able to apply unless nobody there is left in the open (SPEC §3.9). In an International cell the page does not fully show before the reveal whether the outbreak has reached Brazil. In the rehearsal Brazil is reached only by this import; issue it anyway (the learning point is the unconfirmed report) |
| Week 5 | Turn 3 (week 5) | **Cover-up exposed** in India: the room sees India admit its outbreak in the news | Video spread online | All teams | Ask what earlier signs were missed; decide whether to declare an international emergency (recorded only) | 2, 4 | Issue it anyway (a denial in the news is a learning point too), or issue a live Cover-up exposed on a country that Truth now lists |
| Week 6 (180 minutes only) | Not issued: no turn starts in week 6 (or issue it live at week 5) | **Another government's order**: Japan grounds all flights; the room sees the order's public news | Japan's government | All teams | Decide how to respond to a measure that goes beyond the recommended posture | 3, 4 | Always applies |

In the planner: the news inject uses the library text "hospitals" with the Philippines filled in and the truth flag set
to true; every inject is announced and addressed to all teams. For two-week turns, schedule the injects at weeks 1, 3,
3, 5 and 5, so that Rehearse checks each on the day it will be issued (left at weeks 1–5, they still arrive at those
boundaries, but the week-2 and week-4 injects are checked a week early); leave Japan's order out or issue it live at
week 5.

**Learning points and the expected discussion:**

1. **News (week 1).** A media report from a country that has reported nothing. The cell has no figures, only news (from
   week 1 the news also shows infected travellers on flights from Manila). Expected discussion: how unofficial reports
   are assessed and verified (IHR (2005) articles 9 and 10), and what, if anything, to tell all governments now
   (article 11). A good cell asks the Philippines to share its figures in week 1 or 2.
2. **Silence spotlight (week 2).** Silence is not evidence of absence. Expected discussion: what the cell can and cannot
   infer from a government that reports nothing while flights from its capital carry the infected abroad.
3. **Leaked report (week 3).** A leak gives the ministry's own count of active cases some days before the leak (82 as of
   day 39 in the rehearsal with no decisions), while the government has published nothing and, if the cell asked,
   replied that it had no cases to report. Expected discussion: the gap between knowing and notifying (in the page,
   announcing; article 6: notification to WHO within 24 hours of assessment, which is not a public announcement: section
   10), how to use information that cannot be confirmed, and what to say in public without repeating a rumour.
4. **Imported cases (week 4).** Unconfirmed reports of infected travellers in a new continent. Expected discussion: points
   of entry and travel measures, whether the recommended posture is proportionate, and who bears its costs.
5. **Cover-up exposed (week 5).** Another government admits an outbreak it knew of. Expected discussion: what would have
   been needed to see it earlier, and what the cell would need to declare an international emergency (article 12; in
   the page the declaration is recorded only).
6. **Another government's order (week 6, 180 minutes only).** A state grounds all flights, beyond the cell's
   recommendation. Expected discussion: additional measures and their justification (article 43: a State Party whose
   measure significantly interferes with international traffic must give WHO its public-health rationale, and WHO may
   ask it to reconsider), temporary and standing
   recommendations (articles 15–18), and how an international body responds without power to compel.

---

> **Facilitator only: do not share.**
>
> These facts come from F's headless rehearsal in Node (package 13), with the six scheduled injects and one "share your
> figures" request to the Philippines in week 2, and no other decision by the room (one-week turns). Replay is exact only
> on the same engine (SPEC B.1 item 28). **Rehearse on the session's own machine confirms only the first official
> report (day 35), the planned end and each scheduled inject's mark; check who covers up with Truth now at each
> boundary of the dry run, and the lag in the dry run's report (Week by week); how many countries are reached is not
> shown before the reveal**, and where the browser and this box differ, trust the browser.
>
> - **The first official report.** Day 35, from the United States (one case, from a flight from Manila). The outbreak
>   began in the Philippines (Greater Manila) on day 0; by day 35 it has also reached China and Malaysia.
> - **The lag.** At week 3's boundary (day 49) the world's official figures show 3 cases against 5,546 true victims. At
>   week 4's (day 56), after the Philippines announces, 1,192 against 11,193.
> - **Where it goes.** 4 countries infected at week 1's boundary, 11 at week 2's, 18 at week 3's (among them India, the
>   United Kingdom, Germany, Turkey, Canada, Japan, Liberia and Australia), 26 at week 4's, 31 at week 5's and 36 at
>   week 6's (day 70); 46 by the planned end (day 77). Brazil is infected only by the facilitator's week-4 import.
> - **Who covers up when** (knows of its outbreak; announces it):
>   - the Philippines: day 39; day 52 (after week 3's boundary, so the room sees its admission in week 4's news);
>   - India: day 53; day 63, when the week-5 inject exposes it (it would have announced on day 64);
>   - Thailand: day 56; day 60. South Korea: day 56; day 59. The United Kingdom: day 60; day 65;
>   - Brazil, seeded by the import: day 62; day 72. Germany: day 65; day 69. Japan: day 67; day 68;
>   - Taiwan: day 69; day 72. Italy: day 69; not by day 77. Canada: day 76; not by day 77.
> - **The share request.** Staged in week 1 or week 2, it is answered at the next boundary: "The Philippines replies that
>   it has no cases to report", while it is covering up.
> - **The room's decisions change the run from the first commit.** In the rehearsal, raising world surveillance to ×2 in
>   week 1 made India announce before week 5, so the week-5 inject showed nothing to the room and the facilitator panel
>   said "India has already announced"; raising the recommended travel posture in week 1 left India not covering up at
>   week 5, so the room saw "Reports of hidden attacks in India; the government denies them"; surveillance at ×4 with
>   the strictest posture made the Philippines announce by week 3, so the share request came back with its count. So,
>   **before issuing each scheduled inject, open Truth now (projector blanked)**: it lists every country covering up now
>   and whether each scheduled inject still to come can apply. If India is not covering up at week 5, issue the inject
>   anyway (a denial in the news is a learning point too), or keep it and issue a live Cover-up exposed inject on a
>   country that Truth now lists.
> - **In two-week turns** (F's rehearsal of that agenda, with the share request staged in turn 1 and no other decision):
>   at week 3's boundary (day 49) the Philippines replies that it has no cases to report, and the silence spotlight and
>   the leak (82 as of day 39) are issued; at week 5's (day 63) the world's official figures show 1,206 cases against
>   21,459 true victims, India and the United Kingdom are denying, the imports reach Brazil and India's cover-up is
>   exposed; Brazil, seeded on day 63, knows of its outbreak from day 69 and has not announced by the planned end (day 77).

---

### (b) Variant: disease mode, a Country cell for the participants' own country, COVID-19-like preset recommended

Each country's run differs, so the guide gives the settings and a method, not an outcome: the facilitator rehearses
their own.

**The settings:**

1. In **New outbreak**, under "Simulation: choose 1 of 5", choose the **COVID-19-like (2020)** card among the four
   diseases; that also sets "Disease outbreak (illustrative)". Under "World response at the start" the page pre-selects
   the Stay-at-home level Late ("Stay-at-home set to Late for COVID-19-like (2020)"), and "Why this level?" says why. In
   "First infections in", choose a country other than the home.
2. **Plan an exercise**: "Use the outbreak set in New outbreak"; cell **Country**, home the participants' country;
   teams and objectives; timing **automatic start**, weeks **6**.
3. **Rehearse**, and read the home's days: when the outbreak first reaches the home, and when the home detects it,
   announces it (in disease mode no country falls or collapses).
4. **Find a scenario** if the run ends early or does not reach the home.

**The method:**

- **Will the ministry face the decision to go public?** In disease mode a country detects its own outbreak only once
  people are in hospital (imported cases and other countries' leaks still reach it: README, "Governments and official
  figures"; SPEC B.1 item 52), so detection often comes weeks after the first infection. In F's rehearsals with this
  preset (16 homes × 5 seeds, the outbreak from China), the home detected its outbreak inside a 6-week session in only
  27 of 80 runs with the default 14-day lead (32 of 80 with a 7-day lead, 17 of 80 with a 28-day lead). In the other
  runs the Health ministry sees "Your ministry has confirmed no cases." and cannot go public, so the variant's central
  decision is missing. **The method:** Rehearse and read the home's detection day; then, in the planner's Timing step,
  choose **On a chosen day** (the start day's field is disabled until then) and set the start day one to two weeks
  before it, so that detection falls in week 2 or 3; Rehearse again to confirm. ("Find a scenario" does not filter on
  detection, but its list gives a seed's detection day where the rehearsal reaches one.)
- **Is the home simulated as covering up?** A gap between the detection and announcement days is a cover-up. In F's
  rehearsals it was uncommon with this preset but did occur. If it occurs, apply section 3's options before the day.
- **The automatic start can fall late in the run.** In F's rehearsals from China it often fell after day 200, because
  the outbreak can smoulder in its first country for months (SPEC B.1 item 60). Start then runs the page to that day
  before the briefing; allow a moment.
- **The decisions specific to disease mode**: the Health ministry's **Home stay-at-home order** (Standing policy, Order
  now, Bar orders), and, in an International cell, Health emergencies' **Stay-at-home policy** (Never, Late, On the
  count, Early). Both are simulated. Every stay-at-home order also announces that government's outbreak and seals its
  land borders, which stay sealed after the order lifts. This applies to the ministry's Order now, the home's standing
  rules, and any government under the world's Stay-at-home policy. So in disease mode Order now also ends a cover-up,
  from the next day, as Go public now does the same day.
- **The stamp.** Every pathogen brief, report, sheet and copied or saved text carries the line
  "Illustrative scenario: not a forecast". Point it out at the welcome.
- **Injects** keep their kinds. A leak's field estimate reads "Aid workers in … estimate about … people infected", an
  import "Unconfirmed reports of infected travellers arriving in …", and the neutral cover-up line, in disease mode,
  "Reports of an unreported outbreak in …; the government denies them".

> **If you use the 2009 H1N1-like preset: how unrealistic its reporting and its tempo are.**
>
> The page's official-figures model is not specific to any disease (per-disease reporting factors are an open choice,
> SPEC B.2 item 37). With this preset it therefore gives the room a far clearer and faster picture than officials had in
> 2009:
>
> - official figures under-count infections only about twofold: 2.02–2.08 infections per reported case in the United
>   States in the design check (SPEC Appendix A35), against Reed and colleagues' 2009 estimate of 79 (47–148);
> - deaths are under-counted about 2.5-fold (2.48–2.51 worldwide; SPEC Appendix A35), against roughly 10- to 15-fold
>   for 2009 in the two studies A35 cites (Dawood 2012; Simonsen 2013);
> - separately, and not because of the official figures, its international spread is compressed: the middle half of
>   the simulated first arrivals in other countries falls within about two weeks, against about six weeks for the middle
>   half of the first reported cases in 2009 (interquartile spans; the row `pathogen.h1n1.timing`, SPEC Appendix A35,
>   with both spans in `tools/realism-p11-pathogen.json`). A likely contributor is the preset's fast early growth;
>   another is that 2009's reporting delays widen the real span. Neither has been analysed (the methods write-up,
>   `docs/methods.md`, section 4).
>
> That undercuts the first objective (deciding on late, incomplete and missing information). Prefer the COVID-19-like
> preset; if you use this one, say so to the room at the welcome and in the debrief.

## 9. Inject ideas

### The page's seven kinds

| Kind | What the room sees | Purpose | A good week | Audience; announced or silent |
|---|---|---|---|---|
| **News** | The text, from the facilitator or a library of 12, marked as news; its truth flag shows only in the report | Rumour and unofficial reports; risk communication | Week 1, to open a thread | All teams; announced |
| **Leaked report** | A ministry's own count, or aid workers' estimate where the government does not know | Unconfirmed but true information; verification | Weeks 2–4, on a silent country | All teams, or the team that would receive it; announced |
| **Silence spotlight** | That a country has published no figures for some weeks, or reported no cases while neighbours have | Silence is not absence | Weeks 2–3 | All teams; announced |
| **Another government's order** | The order's public news | Measures beyond recommendations; pressure to follow | Week 3 onwards | All teams; announced |
| **World posture** (Country cells only) | The change's public news | A changed international context | Any week | All teams; announced |
| **Imported cases** | "Unconfirmed reports of infected travellers arriving in …" | Points of entry; verification; travel measures | Weeks 3–5 | All teams; announced |
| **Cover-up exposed** | The government admits its outbreak, if it was covering up; otherwise a denial, or nothing if it had announced | The cost of a late public announcement (IHR notification is a separate question for the debrief: section 10) | Weeks 4–6 | All teams; announced |

Any inject can be made silent: it is still recorded, and only its own line is hidden from the room. The public news of a
simulated change shows either way: another government's order, a World posture change, or a government's admission
after Cover-up exposed. So only a silent Imported cases inject changes the run with no headline (the simulation's own
news of the arrival is hidden too). The README's [Exercise mode (package 10)](../README.md#exercise-mode-package-10) section has the full inject
table.

**Re-targeting the injects for your own seed.** In the planner each scheduled inject shows whether it would apply in
the rehearsal, with the reason. Aim the silence spotlight and the leaked report at a country that covers up in weeks
2–3, the cover-up exposed at one that covers up at week 5, and the imports at a country the outbreak has not reached (to find such a
country for your own seed, end a dry run with End now at that week's boundary and use Show the true map). To find a
country that covers up in a given week, schedule trial Cover-up exposed injects and read their marks, one trial at a
time, then Rehearse again without them (section 3, "Make your own seed for a real session").

### Injects the facilitator voices (never entered in the page)

- A journalist's question to External relations (or Foreign affairs): "Can you confirm the outbreak in …?"
- A minister who wants one number for a press conference in ten minutes.
- The international health body asks the government to verify a report within 24 hours (Country cell; an in-world
  version of IHR article 10, named generically, as the page's texts are).
- An airline asks whether to suspend flights to an affected country.
- A neighbouring ministry asks for the cell's figures.
- A rumour on social media about a cure or a closure (risk communication).
- A hospital reports that it is filling up.

Voice them in the first two minutes of a turn, and note them on the run sheet so the debrief can return to them.

## 10. Debrief and review

### Terms

A **hot wash** is the short, immediate debrief straight after the exercise, which is what the session's own debrief
item is; the **facilitators' debrief** (facilitator, controller and evaluators, straight after the participants leave,
20–30 minutes) follows, and then the **exercise report** (WHO's Simulation Exercise Manual uses "exercise report", noting that such reports are sometimes
called after-action reports). WHO's **after action review (AAR)** is a review of a real response to a real event
(WHO/WHE/CPI/2019.4), not of an exercise. So the page's "after-action report" is described here as the exercise's
**debrief record**, not a WHO AAR.

### The debrief's structure

The hot wash follows the general approach of WHO's AAR guidance, which describes an AAR as a structured, facilitated
discussion of what was in place before the response, what happened during it, what went well and less well and why,
and how to improve (WHO/WHE/CPI/2019.4, PDF p. 37; section 14). Questions 2–5 follow that; question 1 is this guide's
adaptation for an exercise. The five questions:

1. What did you expect would happen?
2. What happened?
3. What went well, and why?
4. What could be improved, and why?
5. What will you do next, and who will do it?

25–30 minutes cannot hold the five questions, every section of the report and every IHR question below. **Choose in
advance**, by cell and objective, three or four IHR questions (for the sample: articles 9 and 10, 11, 12, and 15–18 or
43), and show only the report's sections that serve them. The report's sections, in order: the reveal; week by week
(what the room saw against what was true); decisions examined (each reason, what was seen and what was true on its day,
and the information lag); the baseline (the same injects with none of the cell's decisions); the injects and the truth
behind each; requests and answers; and the comparison between cells when records are pasted. The report also generates
up to 8 debrief prompts, phrased neutrally. What the hot wash does not reach goes to the facilitators' debrief and the
exercise report (section 11).

### Outcome bias: judge the process, never the simulated result

> **Read this box at the start of the reveal, before "Show the true map". It is repeated on handout H7.**
>
> - Each counterfactual in the after-action report ("the run without this order", the baseline) is a **single
>   stochastic run**. Another run could differ.
> - The size of every intervention's effect in the page (border closures, travel policy, cordons, martial law,
>   stay-at-home orders) is a **design value of the tool, not evidence**.
> - So **simulated outcomes are not evidence for or against travel restrictions or coercive measures**, and the debrief
>   never says that a measure "worked" or "failed" because of what the simulation showed.
> - The **baseline** and the **comparison between cells** show victims under different decisions in a model whose
>   intervention effects are design values: a lower figure is not evidence that a measure worked.
> - Judge decisions on **process**: the information used, its timing, the rationale recorded, and notification and
>   information sharing.

With officials, do not open "What happened next" (the run continued to its outcome); if you open it, read its label
aloud first: it is the simulation's own story, not a forecast.

### Debrief questions tied to IHR (2005)

Each question is worded neutrally and never presumes that a closure was right. IHR articles are cited from the third
edition (2016). The 2024 amendments (resolution WHA77.17, adopted on 1 June 2024) entered into force on 19 September
2025 for most States Parties, and on 19 September 2026 for the four States Parties that had rejected the 2022
amendments; they apply differently by State, since some States Parties rejected them or entered reservations. Country-cell questions therefore speak of
"your country's obligations". The "Cell" column says which cell each question fits.

| IHR article | Subject | Cell | Debrief question |
|---|---|---|---|
| Art. 3 | Principles: implementation with full respect for the dignity, human rights and fundamental freedoms of persons | Both | The page has cordons, stay-at-home orders and martial law. How did you weigh rights and proportionality in your decisions or recommendations? |
| Art. 4 | Responsible authorities: the National IHR Focal Point; the 2024 amendments add a National IHR Authority | Country | Who in your team played the focal point's role, and was it clear who could notify? |
| Art. 6 | Notification: assess with the Annex 2 instrument, notify within 24 hours of assessment | Country | When did your government "know"? What did the ministry's own count say against the public figures, and what did your country's obligations require at that point? |
| Art. 7 | Information-sharing during unexpected or unusual public health events | Country | What did you share with the international health body about events you could not yet explain, and when? |
| Art. 9 | Other reports: reports from sources other than notifications | Both | How should unofficial reports, such as the leaked report and the silence spotlight, be treated? |
| Art. 10 | Verification: a State Party replies to a request for verification within 24 hours | International | When you asked a government to share its figures and got silence or "no cases to report", what did you do next, and when? |
| Art. 10 | Verification, as above | Country | When the international health body asked you to verify a report (a voiced inject, section 9), did you acknowledge it and reply within 24 hours, and with what? |
| Art. 11 | Provision of information by WHO to all States Parties | International | What did you tell all governments, when, and on what information? |
| Art. 12 | Determination of a public health emergency of international concern; the 2024 amendments add a "pandemic emergency" | International | What would you have needed to see to declare an international emergency, and whom would you have consulted? (In the page the declaration is recorded only.) |
| Arts 15–18 | Temporary and standing recommendations, their criteria, and recommendations on travellers and conveyances | International | Was the travel posture you recommended the least restrictive that met your aim, and how did you explain it? |
| Art. 43 | Additional health measures: no more restrictive or intrusive than reasonably available alternatives; based on scientific principles and evidence; for measures that significantly interfere with international traffic, the health rationale goes to WHO within 48 hours of implementation | Country | What evidence and rationale did you have **at the time of the decision**, and did you share it? (The simulated outcome is not evidence for or against the measure: see the box above.) |
| Art. 43 | Additional health measures: a State Party whose measure significantly interferes with international traffic must give WHO its public-health rationale and relevant scientific information, and inform WHO within 48 hours of implementation; WHO may ask it to reconsider | International | When a government went beyond your recommendation (in the sample, Japan's grounding), did it give you its public-health rationale, did you ask for it if not, and did you ask it to reconsider? |
| Art. 44 | Collaboration and assistance | Both | What assistance did you ask for or offer, and what stood in the way? |

**Where the page differs from the IHR.** The debrief treats each of these as a discussion point, not as how the IHR
works:
- In this simulation every government follows the International cell's recommended travel posture. Real States Parties
  decide their own measures.
- In disease mode every government also follows the International cell's Stay-at-home policy, and each order announces
  that government's outbreak; real States Parties decide their own measures.
- "Declare an international emergency" is recorded only, because the simulation's global alert cannot be set by hand
  (README, [Cells, teams and decisions](../README.md#cells-teams-and-decisions)); a real declaration has effects the page
  does not model. Under the IHR, temporary recommendations follow the determination of an emergency (article 15); the
  page lets the posture change at any time.
- **Notifying is not going public.** In the page a government tells the world only by a public announcement: Go public now,
  or, as a side effect, a stay-at-home order in disease mode or the standing rules' martial law in zombie mode; the
  model's cover-up ends only with a public announcement. Under the IHR, notification goes to WHO through the National
  IHR Focal Point within 24 hours of assessment (article 6) and is not itself a public announcement; WHO shares it with
  other States Parties in confidence. Information from a notification is not made generally available until an
  emergency is determined or another condition of article 11 is met; WHO consults the notifying State first, and may
  make it public only when other information about the event is already public (article 11). In the debrief, ask separately when the team
  would have notified WHO and when it would have gone public.

Risk communication questions draw on WHO's guideline "Communicating risk in public health emergencies" (section 14):
what did you say, to whom, when, and how did you say what you did not know?

### Optional: an Annex 2 exercise

If the contingency allows (about 10 minutes), walk the Health ministry (Country cell) or Health emergencies
(International cell) through IHR Annex 2's decision instrument for one event from the session, for example the leaked
report. Its four questions: Is the public health impact of the event serious? Is the event unusual or unexpected? Is
there a significant risk of international spread? Is there a significant risk of international travel or trade
restrictions? A State Party that answers yes to any two of the four notifies WHO under article 6. Then compare the
day the room would have notified with the day the simulated government announced. The instrument's flowchart also
names diseases that are always notifiable and diseases for which the instrument must always be used; human influenza
caused by a new subtype is among the first, as this guide's reviewer recalls it [unverified: the flowchart could not be
read as text from WHO's consolidated PDF on 2026-10-22; check the instrument itself]. In a disease-mode session, ask
which the preset resembles.

## 11. Evaluation

- **Were the objectives met?** Each evaluator uses handout H6, by objective and capability, and records observations,
  not scores.
- **The participants' feedback**: handout H8, collected at the close.
- **The exercise report and the improvement plan.** Within two weeks, the facilitator writes the exercise report from the
  evaluators' notes, the facilitators' debrief, the hot wash and the page's report (Copy the report, or Save report in a page opened directly), and
  lists the actions agreed, with an owner and a date.
- **The IHR monitoring and evaluation framework.** Its four components are mandatory annual reporting and three
  voluntary ones: after action reviews, simulation exercises and voluntary external evaluation (WHO/WHE/CPI/2018.51).
  Whether a Zed Atlas session counts towards a country's reporting is for its National IHR Focal Point to judge. This
  guide claims nothing.

## 12. Limits a facilitator must know

From exercise mode (package 10; SPEC B.1 items 21–46):

- **Developer tools show the truth** to anyone who opens them in the browser.
- **One screen per cell**: cells on several devices are compared afterwards, not linked live.
- **World levers are global**: a Country cell's national surveillance, cordons, hospitals, screening and diplomacy are
  recorded, not simulated.
- **Recorded-only decisions** change nothing in the run.
- **A sealed border cuts only inbound crossings**, and "Kept open by order" holds through a collapse.
- **The standing rules keep acting**: the home government's own rules still announce on their planned day, order
  martial law (in disease mode, a stay-at-home order) on their count, which also announces the outbreak and seals the
  land borders, and close on their triggers; teams can act earlier, not delay an announcement.
- **Imported cases** enter in the country's default region.
- **The record's check** catches damage in transit, not deliberate editing.
- **Replay across browsers**: replay, Resume and verification are exact only in the same browser engine.
- **Storage**: the saved exercise lives in one browser on one device; with two tabs open, the last to save wins.
- **The claude.ai viewer blocks Save and Print**; Copy works there.
- **The engine's texts** (its dispatches and status labels) are in English.

Package 13's additions:

- **Intervention effects are design values**, and each counterfactual is one run (section 10).
- **A Country cell may show the participants' own government covering up** (section 3).
- **This guide has not been piloted** with trainers or in a real session.
- **The page's own guide has a sentence comparing the model with a ranking of countries by airport size that
  over-reads** (the methods write-up, `docs/methods.md`, sections 9.3 and 10; SPEC §5.8): the one run a session shows
  is no better evidence than that ranking. Do not repeat that sentence to the room.

From disease mode (package 11; those of SPEC B.1 items 47–87 a facilitator needs):

- **The stamp**: every run is an illustrative scenario for training, not a prediction of any disease.
- **Illustrative presets**: one well-mixed crowd per country or region, with no age structure, no hospital bed limit
  and no prior immunity.
- **Stay-at-home orders act the same way for every disease** (per-disease weights are an open choice, SPEC B.2 item
  30).
- **The official figures are not disease-specific** (SPEC B.2 item 37): with the H1N1-like preset they are far more
  complete than in 2009 (section 8 (b)).
- **The H1N1-like preset's spread is compressed**, not because of the official figures: the middle half of its
  simulated first arrivals abroad falls within about two weeks, against about six weeks for 2009's first reported cases
  (section 8 (b)); its causes are not analysed.
- **"Where it went next" in one run is not evidence about real spread**: the arrival order a session shows is one
  stochastic run, and in-sample, arrival order mostly tests the air network and the origin, not the disease parameters
  (SPEC B.1 item 47; the methods write-up, `docs/methods.md`, section 9, reports what was checked).

From government-network readiness (package 12; those of SPEC B.1 items 88–114 a facilitator needs):

- **English only** (item 88).
- **The claude.ai version makes network requests** (two pinned CDN scripts without Subresource Integrity, and Google
  Fonts); the offline file makes none (item 90).
- **Edge or Chrome 111 or later** (item 89).
- **Untested** on Windows, in Edge, with screen readers, with contrast themes and under enterprise policies (item 92).
- **Saved data in the offline file** is shared with every other local page in the same browser profile, and may be
  wiped when the browser closes (item 94).
- **Slow engines**: with the JavaScript compiler off, replays run many times slower (item 95).
- **Mail gateways and SharePoint** may quarantine, alter or download rather than open the offline file (item 96).
- **The map tooltip** is only partially supported under WCAG criterion 1.4.13 (SPEC Appendix A36).

From the UX package (package 14; SPEC Appendix A39):

- **The planner's draft is not saved**: it lasts while the page stays open. Copy plan or Save plan before a reload.
- **Large text (projector) and "Weeks in this turn" are not saved**: set them again after a reload.
- **Day-0 country orders are not carried** into an exercise planned from a run that waits at day 0.
- **World posture in the planner** fills its "New setting" list at once: the fault of SPEC B.1 item 85 is fixed.
- **The smaller faults package 14 left**, each with its reason, are listed in SPEC Appendix A39.

## 13. Data protection

- The page collects nothing and sends nothing about the session to anyone.
- Free text in a record (team names, reasons, notes, inject texts) can hold personal data. Use role names ("Health
  ministry lead"), not people's names, and keep personal details out of reasons and notes.
- The record stays on the device until Leave: in the browser's local storage under `zed.exercise` in the claude.ai
  version, and `zed-offline-12.exercise` in the offline file, where any other local page in the same browser profile can
  read it. After the session, clear it with the reload cover's **Discard** (pressed twice) or the exercise's **Leave**
  (`docs/offline.md`, section 5.1).
- A copied or saved record or report is a document like any other: store it under your organisation's rules.
- **Third parties.** The claude.ai version runs inside a third-party platform, under that platform's own terms and
  privacy notice, and it fetches scripts from two CDNs and fonts from Google Fonts, which see each participant device's
  IP address and browser details; data-protection law in several jurisdictions treats an IP address as personal data.
  Where no third party should be involved, use the offline file, which makes no network request.
- **What the record and the report hold.** The teams' reasons and notes go into the session record and the exercise
  report, by role. Tell participants so (handout H1's ground rules), and agree the report's distribution with the
  sponsor beforehand (section 5).

## 14. References

Verified on 2026-10-22 against WHO's own publication pages or the document itself, unless marked. Every WHO work listed
is cited, never adapted, and keeps its own licence (CC BY-NC-SA 3.0 IGO where the entry states one); this guide's own
licence (CC BY 4.0, `NOTICE.md`) does not extend to them.

**WHO**

- WHO Simulation Exercise Manual. Geneva: World Health Organization; 2017 (WHO/WHE/CPI/2017.10). Licence: CC
  BY-NC-SA 3.0 IGO. https://www.who.int/publications/i/item/WHO-WHE-CPI-2017.10 (accessed 2026-10-22; exercise types,
  phases, inject matrix and exercise report checked in the document).
- Guidance for after action review (AAR). Geneva: World Health Organization; 2019 (WHO/WHE/CPI/2019.4). Licence: CC
  BY-NC-SA 3.0 IGO. https://www.who.int/publications/i/item/WHO-WHE-CPI-2019.4 (accessed 2026-10-22); its description of
  an AAR read in the PDF from WHO IRIS,
  https://iris.who.int/server/api/core/bitstreams/79acf9d2-c963-4d25-8c75-9160e8859c7f/content (PDF p. 37, accessed
  2026-10-22). Its toolkits
  cover four formats: debrief, working group, key informant interview and mixed method
  (https://www.who.int/publications/m/item/aar-toolkits).
- The global practice of after action review: a systematic review of literature. Geneva: World Health Organization;
  2019 (WHO/WHE/CPI/2019.9). Licence: CC BY-NC-SA 3.0 IGO.
  https://www.who.int/publications/i/item/WHO-WHE-CPI-2019.9 (accessed 2026-10-22).
- Country implementation guidance: after action reviews and simulation exercises under the International Health
  Regulations 2005 monitoring and evaluation framework (IHR MEF). Geneva: World Health Organization; 2018
  (WHO/WHE/CPI/2018.48). Licence: CC BY-NC-SA 3.0 IGO. https://www.who.int/publications/i/item/WHO-WHE-CPI-2018.48
  (accessed 2026-10-22). WHO's page states that a second version was released in November 2021; it was not read.
- International Health Regulations (2005): IHR monitoring and evaluation framework. Geneva: World Health Organization;
  2018 (WHO/WHE/CPI/2018.51). Licence: CC BY-NC-SA 3.0 IGO.
  https://www.who.int/publications/i/item/international-health-regulations-(-2005)-ihr-monitoring-and-evaluation-framework
  (accessed 2026-10-22; the four components checked in the document).
- International Health Regulations (2005), third edition. Geneva: World Health Organization; 2016. ISBN
  978-92-4-158049-6. https://www.who.int/publications/i/item/9789241580496 (accessed 2026-10-22; WHO's page states no
  licence; the article headings and the text of articles 3, 6, 10 and 43 and of Annex 2 were checked in the document;
  article 11 by the internal citation checker on 2026-10-22; article 43's paragraphs 3–5 also against WHO's consolidated
  text as amended in 2014, 2022 and 2024, https://apps.who.int/gb/bd/pdf_files/IHR_2014-2022-2024-en.pdf, accessed
  2026-10-22).
- The 2024 amendments to the IHR: resolution WHA77.17, adopted on 1 June 2024; in force from 19 September 2025, and from
  19 September 2026 for the four States Parties that had rejected the 2022 amendments (WHO, "International Health
  Regulations: amendments", https://www.who.int/indonesia/q-a/item/international-health-regulations-amendments). The
  amendments introduce a "pandemic emergency" alert level and National IHR Authorities. Eleven of the 196 States
  Parties rejected the 2024 amendments (WHO news release, 19 September 2025,
  https://www.who.int/news/item/19-09-2025-amended-international-health-regulations-enter-into-force); both accessed
  2026-10-22. The article numbers of the amended text (article 1's definitions, article 4's National IHR Authority and article 12's
  pandemic emergency) were checked against the annex of resolution WHA77.17
  (https://apps.who.int/gb/ebwha/pdf_files/WHA77/A77_R17-en.pdf, accessed 2026-10-22, by the internal citation
  checker); the US Congressional Research Service's summary IF12139 and the EU Council document ST-15621-2024-ADD-1 are
  secondary sources consistent with it.
- Joint external evaluation tool: International Health Regulations (2005), third edition. Geneva: World Health
  Organization; 2022. ISBN 978-92-4-005198-0. Licence: CC BY-NC-SA 3.0 IGO.
  https://www.who.int/publications/i/item/9789240051980 (accessed 2026-10-22). The technical-area codes and names in
  section 2 were checked against the tool's contents page (the PDF from WHO IRIS,
  https://iris.who.int/server/api/core/bitstreams/f9a1d72f-d8e4-4abe-900f-040829de686d/content, accessed 2026-10-22).
- IHR (2005) States Parties self-assessment annual reporting tool, 2nd ed. Geneva: World Health Organization; 2021.
  ISBN 978-92-4-004012-0. Licence: CC BY-NC-SA 3.0 IGO. https://www.who.int/publications/i/item/9789240040120
  (accessed 2026-10-22); the PDF
  (https://cdn.who.int/media/docs/default-source/health-security-preparedness/cap/spar/9789240040120-eng-new.pdf,
  accessed 2026-10-22) confirms, in its capacity list (PDF p. 11), the codes and names C2, C5, C7, C10 and C11. The 15
  capacities are also listed at https://www.who.int/data/gho/data/indicators/indicator-details/GHO/sdgihr2021 (accessed
  2026-10-22).
- Communicating risk in public health emergencies: a WHO guideline for emergency risk communication (ERC) policy and
  practice. Geneva: World Health Organization; WHO's page dates it 10 January 2018. ISBN 978-92-4-155020-8. Licence: CC
  BY-NC-SA 3.0 IGO. https://www.who.int/publications/i/item/9789241550208 (accessed 2026-10-22).
- A practical guide for developing and conducting simulation exercises to test and validate pandemic influenza
  preparedness plans. Geneva: World Health Organization; 2018. ISBN 978-92-4-151450-7. Licence: CC BY-NC-SA 3.0 IGO.
  https://www.who.int/publications/i/item/9789241514507 (accessed 2026-10-22).
- Handbook for developing public health emergency operations centre: part C: training and exercises. Geneva: World
  Health Organization; 2018. ISBN 978-92-4-151513-9. Licence: CC BY-NC-SA 3.0 IGO. https://iris.who.int/handle/10665/311545
  (WHO IRIS's record, accessed 2026-10-22, gives this title, the ISBN and the licence).
- Guidance for conducting a country COVID-19 intra-action review (IAR). Geneva: World Health Organization; 23 July 2020
  (WHO/2019-nCoV/Country_IAR/2020.1). Licence: CC BY-NC-SA 3.0 IGO.
  https://www.who.int/publications/i/item/WHO-2019-nCoV-Country_IAR-2020.1 (accessed 2026-10-22).

**Other**

- European Centre for Disease Prevention and Control. Handbook on simulation exercises in EU public health settings: how
  to develop simulation exercises within the framework of public health response to communicable diseases. Stockholm:
  ECDC; May 2014. ISBN 978-92-9193-226-9. doi:10.2900/35657 (as printed in the handbook; it does not resolve at doi.org,
  checked 2026-10-22).
  https://www.ecdc.europa.eu/en/publications-data/handbook-simulation-exercises-eu-public-health-settings (accessed
  2026-10-22; ECDC's page and the PDF's imprint page, read 2026-10-22).
- Stoto MA, Nelson C, Piltch-Loeb R, Mayigane LN, Copper F, Chungong S. Getting the most from after action reviews to
  improve global health security. Globalization and Health. 2019;15:58. doi:10.1186/s12992-019-0500-z.
- Centers for Disease Control and Prevention. "Preparedness 101: Zombie Apocalypse", Public Health Matters blog, 16 May
  2011, by Ali S. Khan. [unverified: the original page no longer resolves (HTTP 410 on 2026-10-22); the title, date and
  author are as press reports of May 2011 give them.]

Editions in other languages are not cited (section 1, "Languages").

## Annex: the handouts

The handouts are one static file, `docs/facilitator/handouts.html`: no script, no external request, system fonts, light
colours. Open it in any browser and print it with the browser's Print command:

- paper A4 (Letter works; the margins are set for A4), margins as set by the file, colour optional;
- each handout starts on a new page; the six role cards (H2) print one per page, so each team gets its own;
- as laid out, H1, H5, H7 and H9 take two pages each and H4 three (the blank card; the sample's injects; the six sample
  cards), 20 pages in all; print double-sided. The layout was changed after the last test print and was not re-printed
  [unverified], so check the print preview, since browsers differ;
- the participant handouts (H1, H2, H7 and H9) print at 12 point. For a larger copy, print A4 scaled to A3, or set the
  print dialog's scale to 141%;
- blank fields are for writing by hand.

| Handout | For | Print |
|---|---|---|
| H1, participant briefing | Every participant | One each |
| H2, role cards (six) | Each team: its own card | One card per team member |
| H3, decision log | Each team (paper backup) | Two per team |
| H4, inject cards | Facilitator only | One set |
| H5, facilitator run sheet | Facilitator and co-facilitator | Two |
| H6, evaluator observation form | Evaluators and note-takers | One each, per objective |
| H7, debrief questions card (two pages) | Facilitator; optionally every participant after the reveal | One each |
| H8, participant feedback form | Every participant, at the close | One each |
| H9, glossary card | Every participant; interpreters in advance | One each |

H4 carries the sample's injects and H5 the session's own; both must stay with the facilitator until the reveal.

The handouts are in the project's own words, not adapted from WHO's templates, and in English only.
