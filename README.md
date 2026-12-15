# Sapling
**By:** Matthew Glass (mglass2)
**Course:** BMIS 235 Final Project
**Live site:** https://sapling.mglass2.workers.dev

A home base for finance students recruiting for internships: contacts, call notes, applications, interviews, and club work in one place, turned into follow-ups, cold emails, and interview prep.

## My path
Claude Code connected to this GitHub repo, deployed through Cloudflare Workers (every push to `main` updates the live site).

## Ideas log
Matthew's ideas, captured as he talks them through. Claude builds from this list.

**From the first voice session (Dec 8):**
- [built] Profile first: who you are (school, grad year, major, hometown) and where you're at in recruiting.
- [built] Needs assessment: Sapling looks at your stage, calls so far, and resume, and gives next steps.
- [built] School resources: list what your school gives you (FactSet, WSJ, NYT, IBISWorld, etc.) and how to use each.
- [built] Lobby dashboard that keeps everything orderly in one place.
- [built] Backup file so your Sapling never gets lost, even if a chat or device "forgets."
- [built] Console-style lobby inspired by the PS5 home screen: a row of tiles that grow when selected, with a spotlight panel under them. Arrow keys work too.
- [built] Roundup: this week's headlines for your sectors and the firms you're applying to, pulled by a small Cloudflare Worker (no API key needed).
- [planned] AI-written summary of the roundup, tailored to your role (for example an Industrials sector reporter interviewing for FIG).
- [principle] Keep it clean and immersive, not a cockpit like FactSet.
- [built] My work library: case competitions, stock pitches, sector reports, interview cases (like the D.A. Davidson PepsiCo case), club roles, and sources you use, with files stored in your browser and a talking outline for each.
- [built] "What do you read?" answer built from your sources list.
- [planned] AI reads your files (pitches, case studies) and drafts talking points.
- [built] Follow-up planner: for anyone you've talked to, Sapling suggests what to talk about (closing the loop on their advice, news at their firm, a deeper question, your application there, something you can offer) and drafts a coffee or call request with blanks for you to fill in.
- [built] Applications tracker: status, deadlines with countdowns, next steps, and reminders in the lobby when something is due within a week.
- [built] Interview prep links for each application: recent news, WSJ, Wall Street Oasis and Glassdoor interview questions, and LinkedIn alumni search.
- [planned] AI pulls the news and questions in for you instead of linking out.
- [planned] Resume builder for students who don't have one yet.
- [planned] Training modules depending on where you're at.
- [idea] Email connection (Gmail works more easily than school Outlook accounts).
- [built] Contacts table sorted by industry, then firm, then role, with call notes, status, next steps, follow-up dates, and spreadsheet or LinkedIn import.
- [built] Network map: a visual web of who you know, who introduced whom, and which firms they're at, with warm paths into firms. LinkedIn doesn't let outside sites read your connections, but you can download your connections as a file from LinkedIn and load it into Sapling.
- [planned] Skill building paced to the student: suggestions like the SIE exam or a Wall Street Prep course based on interests and free time. Steady growth, not too fast.
- [planned] "Tell me about yourself" versions tailored to who you're talking to: the industry, firm, location, and path (IB, PE, wealth management, etc.).
- [built] Connection tie-ins: each application shows who you already know at that firm and what you talked about, so you can mention them and show you did your homework.
- [idea] Paste a firm's website link and Sapling pulls the key facts, then asks how you want to use them.
- [principle] Sapling is only as good as what it can read from your files, links, and accounts, and it has to do that securely. Data stays in your own browser by default; any account connection must use a real sign-in, never a stored password.

**Changes from Matthew's own testing (Dec 10):**
- [fixed] Pressing Enter in a text box saved and closed the form. Now it moves to the next field, on every form.
- [changed] "Where are you in the process" allowed one answer, which was too black and white. Now you pick everything that's true (networking, applying, interviewing, waiting, and more).
- [changed] "Do you have a resume?" was too vague. Now an 8-point resume check, with free templates (WSO, M&I, McCombs) and tailoring tips for each career path.
- [built] Upload your resume PDF: Sapling reads it in your browser, auto-checks what it can (one page, action verbs, numbers, education first, skills), fills in your experience, and saves the file in My work.
- [changed] Asking for a networking call count felt intrusive and nobody knows it offhand. Sapling now counts the people you've talked to from your Contacts.
- [built] "Where you'd like to work" for internships and after graduation, so Sapling can point out cities where you don't know anyone yet.
- [changed] Resources: "LinkedIn Learning" became LinkedIn; Handshake became "your school's job platform" (like ZagsIgnite); retitled "Resources available to you".
- [idea] LinkedIn autofill: LinkedIn only shares profile data with approved partners, so for now, save your LinkedIn profile as a PDF and upload it like a resume.

**Second round of testing (Dec 10):**
- [fixed] Roundup headlines were months old and sometimes off topic. Sapling now asks three news sources at once, keeps only stories from the last 10 days, drops repeats, and fixes garbled source names.
- [changed] Sectors are now checkboxes, so the roundup searches each one cleanly.
- [changed] Firms only show up in the roundup once you've landed an interview there. Before that, the Applications page shows how far along you are and helps with a cover letter angle: a problem the team has and how you'd help.
- [built] A 5-step progress bar on every application (Researching, Applied, Interviewing, Final round, Offer).
- [built] Drag people around the network map. Connections stay put, the layout is remembered, and "Reset layout" puts it back. (Later replaced by the 3D web, which you spin instead.)
- [built] "Tidy my notes" sorts messy call notes into what you talked about, advice, people mentioned, and next steps. You see it first and choose whether to use it. It can use AI if an API key is added; otherwise it uses built-in rules.

**Claude's own walk-through as a first-time visitor (Dec 11):**
- [changed] The home page now has "Try the demo" and "Start your own" buttons, a picture of the lobby, and a short tour of each page.
- [changed] Every next step in the Lobby has a button that takes you straight to it: the follow-up planner, the application, the resume check, or the outline to finish.
- [fixed] The demo's dates were fixed in the calendar and would have looked overdue after grading day. They now move with today's date.
- [fixed] On a phone, the menu took three rows and the profile form ran off the screen. The menu is now one row you can swipe.
- [changed] The profile form's examples were my own details. They're generic now, and the demo link sits at the top.
- [built] A "Test Sapling" page for classmates: five short tasks and four questions, then they copy their answers and send them to me.

**Brain view (Dec 11, my idea):**
- [built] A "Brain" tab on the Network map: everything in Sapling (people, firms, industries, cities, clubs, my work, applications) as one glowing 3D web you can spin, zoom, search and click. Clicking anything shows its details and connections, with links to open it.
- The look is inspired by the 3D knowledge graph in [The Brain](https://github.com/Hastur-HP/The-Brain) (MIT license). Sapling's version is written from scratch on a plain canvas, with no libraries and no WebGL, so it runs on phones and sends nothing anywhere.
- [changed] The demo now has 26 made-up contacts so its web isn't sparse.

**The whole site goes immersive (Dec 11, my call):**
- [changed] The Brain is now the entire Network tab, full screen, instead of a box inside a page. The old flat map is gone.
- [built] Every page sits in one dark space, and moving between pages fades smoothly, so the site feels like one place instead of separate pages. (For a few hours the 3D web also floated behind every page; Matthew preferred it only on the map.)
- [built] A full-screen opening on the home page with the web behind the Sapling name.
- [changed] Glass panels, a floating menu, a brighter logo, and on the Network tab the person you pick tells you the chain of introductions that led to them.

**Matthew's feedback on the redesign (Dec 11):**
- [changed] The glowing 3D web now lives only on the Network map. The other pages keep the glass look without it, and the home page has a soft moving glow instead.
- [fixed] Contacts: every firm's table now uses the same column widths, so columns line up down the whole page, and the buttons stay in their own column.
- [built] Light, Dark, and System themes, switched from the menu and remembered in your browser. Dark is the default. The Network map stays dark in every theme, since its web is made to glow.

**More of Matthew's ideas (Dec 11):**
- [changed] My work is now about roles and responsibilities, in plain words any student knows (job or internship, club or team, competition, project, interview task). No more finance-club categories or counts. The filters come from the places you've actually been, so the page fits anyone at any school. Older items move over on their own.
- [built] Bone meal in the Lobby (first called "brain dump"; renamed after the Minecraft item that makes a sapling grow faster): type or paste anything (who you talked to, what they said, what you applied to, what you did) and AI sorts it into new people, updates to people you know, applications and experience. You check every item before it's added.
- [built] The server only answers AI requests from Sapling's own pages and limits how many each visitor can make, so nobody else can run up the AI bill. The Lobby shows whether AI is on.
- [changed] The AI now runs on Cloudflare's own free models (Workers AI), so it works with no API key and no card. The free plan has a daily allowance and simply pauses until the next day if it runs out; it can't charge anything. If an Anthropic key is ever added, Sapling uses Claude instead.
- [built] Bone meal takes files: attach a PDF (like someone's LinkedIn profile saved as a PDF) or a text file. Sapling reads the words in your browser and sends only the words to the AI, which turns a profile into a new contact with their role, firm, background notes and profile link.
- [changed] Each person's profile link (LinkedIn or any other) now shows as a button in Contacts and on the Network map.

**Housekeeping fixes from Matthew (Dec 11):**
- [fixed] Places group by metro area: Bellevue, Kirkland and Redmond count as Seattle; NY, NYC and Manhattan count as New York (and the same for other big cities), on the map and in the Lobby's next steps.
- [fixed] A page could show old details after an edit (pressing Back shows the browser's saved copy, and other tabs didn't know about changes). Every page now refreshes itself when Sapling changed somewhere else, or asks first if you're in the middle of a form.
- [built] Contacts spots a person entered twice and offers to merge them, keeping the newest details and both sets of notes.
- [fixed] Bone meal now handles job changes: "moved to a new firm as associate" updates their firm and title and keeps the old job in their notes.

**Presentation (Dec 12):**
- [built] The presentation is a page of the site, showcase.html, laid out like Dr. Correia's sample: a home slide with my name and my three problem lines (copied in from the home page, so they're only written once), a Solution card that opens the live Sapling, and Takeaways. Every page of Sapling shows a "Back to presentation" button when opened from it. Arrow keys move between parts, F goes full screen, and a timer keeps me near two minutes.

**Final touches (Dec 14):**
- [built] The rising green trend line from my old PowerPoint title slide is back as the intro: it draws across the home page, the logo grows its leaves, and "Sapling" wipes in. It replays on every refresh, every click on Home or the logo, and every Back to the home page, and also on the presentation's first slide.
- [fixed] The presentation timer keeps running while I demo the live site, and the first slide now fits on laptop screens (my name was being cut off at the top on 1280x800 and 1366x768).
- [changed] Network map: the spin starts again 2 seconds after you stop dragging or zooming (it used to wait 4 to 6). The tips box has an X to close it (it stays closed), and a ? button brings it back. In demo mode the map's panels no longer slide under the header.
- [fixed] From a friend's test on my laptop: "Start your own" kept opening my profile. Now, if the browser already has someone's Sapling, it asks whether to open it or start a fresh profile, which is kept separate in that tab (same idea as the demo).
- [changed] The Lobby greeting changes with the time of day (Good morning, Good afternoon, Good evening, Up late?) and mixes in Hi, Hello and Welcome back.
- [added] A friend's test (Bone meal with his contacts at one firm, across two cities) is on the home page under "Did it work?".

## Who made what
**I decided:**
- The problem, and the name Sapling.
- The logo direction: a sapling whose stem is a rising chart line.
- My three-line problem statement (I wrote two drafts; Claude merged and tightened them at my request), plus the presentation Takeaways and the "Did it work?" section (my words, tightened the same way).

**Claude Code (Anthropic's Claude) built:**
- The HTML, CSS, JavaScript, and logo artwork.
- Helped tighten my one-line Canvas problem submission.

**I checked it by:**
- (to come)

## Privacy
This repo and the live site are public. Real contacts, notes, and transcripts are never stored in the repo. The site keeps your data in your own browser, and the demo uses made-up sample contacts.
