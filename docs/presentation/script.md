# Calvin Ratings – Final Presentation Script

About 12 minutes of talk plus 3 minutes of questions. The same text is in each slide's speaker notes. The full demo walkthrough is in [demo-script.md](demo-script.md).

Before rehearsing, fill in the names for **MC**, **Presenter A** (vision and design), **Presenter B** (demo narration), **Demo operator** (drives the phone) and **Presenter C** (assessment).

## Slide 1: Cover

*MC · 0:20*

Good morning. We're Team C, and this is Calvin Ratings. I'm [MC name], and I'll take your questions at the end. [Presenter A] will start with why we built it. [Presenter B] will show you the app live, with [Demo operator] on the phone. Then [Presenter C] will tell you how it turned out.

## Slide 2: The problem

*Presenter A · 0:45*

Picture this. You have an hour between classes, so you walk across campus to Hekman to study. You get there, every table is taken, and it's loud.

Calvin's website can tell you Hekman exists and when it's open. It can't tell you what it's like right now, or which floor is quiet. Google Maps and Yelp don't know Calvin's study rooms, and anyone can post on them. And if you're a new student, you might know a building's name without knowing what it's even for.

That's the gap we built Calvin Ratings for.

## Slide 3: Our vision

*Presenter A · 0:40*

Our vision is a campus app where Calvin students share how each place is right now, so everyone can choose where to go with confidence.

Three things make it different. It's Calvin only: you sign up with your calvin.edu email and confirm it with a code. The reports are fresh: each one has stars, how crowded it is, how loud it is, and when it was posted. And it gives campus context: what each building and floor is for, its hours, and what's there.

It doesn't replace Calvin's website. It adds what the website can't tell you.

## Slide 4: System overview

*Presenter A · 0:50*

Here's how it's built. On the left is the mobile app, written in React Native with Expo and TypeScript. The app never talks to the database directly.

Everything goes through our REST API in the middle, a Node and Express server. It's built in layers: routes handle the web requests, services hold the rules, and a data layer talks to the database.

On the right, Supabase gives us a PostgreSQL database and handles logins. It stores passwords as hashes and emails the sign-up code.

And we test all of it: 337 server tests and 471 app tests run on every pull request.

## Slide 5: REST API

*Presenter A · 0:45*

This is our REST API. On the left are the reads. Anyone can get the buildings with their hours, the spaces with their average ratings, and a space's reviews and comments.

On the right is everything that changes data: signing up, rating, editing your rating, likes, comments, favorites and suggestions. Every one of these needs the token you get when you log in. The server reads who you are from that token, not from what the app sends, so nobody can post as someone else. If you try to change someone else's rating, the server answers with a 403.

## Slide 6: Database

*Presenter A · 0:45*

This is our database: 16 tables in Supabase. The core reads like a sentence: buildings have floors, floors have spaces, and spaces get ratings.

A rating stores the stars, a crowd percentage, a noise level, an optional title and review, when you were there, and whether it's anonymous. Around that are likes and dislikes, comments, favorites, building hours and suggestions.

Each user is linked to their Supabase login, so passwords never sit in our tables. And two-column keys stop duplicates: you can like a rating, or save a space, only once.

## Slide 7: User stories

*Presenter A · 0:35*

We wrote 19 user stories. Here are four you'll see in the demo: rating a place, seeing the highest rated places, rating anonymously, and asking the app for a recommendation.

Let's see it working. Over to [Presenter B] and [Demo operator].

## Slide 8: Live demo

*Presenter B narrates · Demo operator drives the phone · about 4:00*

Follow docs/presentation/demo-script.md: it has every tap and line, and the setup checklist. The steps follow our usability test tasks, and at each one we point out what we fixed after testing.

1. Log in with the demo account. Point out the username hint.
2. ? walkthrough, then Ask Calvin "quiet study spot near the library" and tap a pick: it opens the building.
3. Hekman Library: open now, hours, overall rating, bookmark a space, See reviews.
4. Live feed: open the newest rating, like it, See all reviews.
5. + → Rate a space: crowd slider, noise, stars, title, post anonymously → green check.
6. Profile: the bookmarked space under Pinned Favorite Spots; edit, then delete the rating.
7. + → Suggest a new space, then vote Helpful on another suggestion.

Transition to the next slide: "That's Calvin Ratings. You heard 'in testing' a few times, so let's look at what our testers struggled with and what we changed."

If something stalls: say "the campus Wi-Fi is taking a moment", go to the next step, and come back.

## Slide 9: Usability testing

*Presenter B · 0:50*

We tested the app with Calvin students. They signed up, found places, rated spaces, saved favorites and suggested a space, thinking out loud as they went. Overall they found it fluid and familiar, and most of what they hit was about convenience.

Here's what tripped them up, and what we changed. The keyboard covered the login fields, so the field now stays in view. They tapped a Spot Finder answer and nothing happened, so each pick now opens its building. The crowd slider was hard to adjust, so we made the steps bigger. They couldn't find where to suggest a space, and a bug blocked the form, so plus now offers it and the form works. Rating felt superficial, so ratings now have titles, tips and visit times, and students can reply. And they didn't know what the tab buttons and the live feed were, so we added the walkthrough.

Over to [Presenter C].

## Slide 10: Planned and built

*Presenter C · 0:35*

How does that compare with what we planned? Almost everything in our original requirements is built and running on a real database with real accounts.

One thing changed. We planned an AI agent. Instead, Ask Calvin reads live campus data and everyday wording right on the phone, with no AI model. That makes it predictable and free, but it understands less than a model would.

And one thing isn't done: push notifications when a favorite spot opens up.

## Slide 11: Strengths and weaknesses

*Presenter C · 0:40*

Our strengths: only Calvin students can post, passwords are handled by Supabase, every change is checked on the server, there are 808 automated tests, and our changes came from real testers.

Our weaknesses: the biggest is that the reports are only as fresh as the students posting them. With few users, the information goes stale. The server also still runs on a laptop, closing the app logs you out, and crowd levels are people's estimates, not sensors.

## Slide 12: Postman's five big ideas

*Presenter C · 1:00*

We used Neil Postman's ideas to think about the app's effect on campus.

First, every technology is a trade-off. Students waste less time walking, but they may wander and discover places less. So each place page explains what the spot is for: the app teaches campus, not just ranks it.

Second, there are winners and losers. Students who post shape what everyone sees, a quiet favorite can get crowded once it's popular, and comments can be unkind. Posting can be anonymous, only Calvin students can post, and you can delete your own posts. Reporting is next.

Third, technology carries an ideology. Stars and percentages turn a place into a score, so written reviews and noise levels sit beside the stars.

Fourth, change is ecological. If everyone follows the app, study habits across campus shift. Ask Calvin gives several options, not one, but this is the area we've done the least about.

## Slide 13: Future work

*Presenter C · 0:30*

Next, we'd host the server online so the app works anywhere, and publish it to the App Store and Google Play. Then we'd add push alerts, comment reporting, and occupancy data where Calvin allows it.

Compared with similar apps: Google Maps estimates how busy a place is, but doesn't know study rooms. Yelp is public and built for businesses. Calvin Ratings is Calvin-only and about spaces.

Thank you. [MC name] will take your questions.

## Slide 14: Questions

*MC · 3:00*

Thank you. We'd be happy to take your questions.

MC tips: repeat each question so the room hears it, then pass it to the teammate who knows that part best. Answer technical questions in detail and stakeholder questions in plain words. [Demo operator] can pull up a screen on the phone to help answer. Keep an eye on the clock and close on time.
