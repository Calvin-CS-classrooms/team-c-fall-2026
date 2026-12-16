# Calvin Ratings – Live Demo Script

About **4 minutes**, with the phone mirrored to the screen.

**How to read this:** read each step out loud as you do it. The words in **bold** are what you tap. There's nothing separate to do or say.

The steps follow our [usability test](../UsabilityTestScript.md) tasks. The "In testing" sentences say what testers struggled with and what we changed (from the [usability test report](../UsabilityTestReport.md)). If you're short on time, keep those and skip the rest.

## Before the talk

- [ ] Server and Expo running on the laptop. The phone is on eduroam with the app open on **Log In**.
- [ ] A demo account that already exists, so you don't wait for a sign-up email.
- [ ] A few ratings posted in Hekman today, so the feed and reviews aren't empty.
- [ ] Rehearse once in the room.

**If something stalls:** say "the campus Wi-Fi is taking a moment", go on to the next step, and come back.

---

## 1. Log in · 0:20

"Only Calvin students can use the app. I'll type just my username and password, and tap **Log In**.

New students sign up with their Calvin email and get a code to confirm it. In testing, people left the numbers off their username, so now a hint reminds them."

## 2. Find a quiet place · 0:40

"On Home, I'll tap the **?** in the corner. In testing, people didn't know what the tabs and the live feed were, so we added this walkthrough. I'll **close** it.

Now I'll ask Calvin in the **search bar**: **quiet study spot near the library**.

It uses live ratings, noise, crowds and hours, and explains each pick. In testing, tapping an answer did nothing, so now I'll **tap a building** and it opens."

## 3. Look up a building · 0:35

"Here's **Hekman Library**. It shows whether it's **open now**, its hours, and its overall rating.

Below are its spaces, floor by floor. I'll **bookmark** this one to save it to my profile. And I'll tap **See reviews** on the best rated one."

## 4. See what's happening now · 0:30

"Back on **Home**, the **Live Activity Feed** shows the newest ratings on campus. I'll **tap the newest** one.

I can **like** it, dislike it, or comment. And **See all reviews** shows everything for that space."

## 5. Rate a space · 0:50

"To rate, I'll tap **+**, then **Rate a space**, and pick a **building** and **floor**.

I'll set the **stars**, how crowded it is with this **slider**, and the **noise level**. In testing, the slider was hard to move, so now it goes in bigger steps.

People also said rating felt shallow, so now I can add a **title**, a tip, and when I was there, and others can reply. I'll post this one **anonymously** and **submit**. The green check means it went through."

## 6. Your profile · 0:35

"On **Profile**, here's the space I bookmarked, under **Pinned Favorite Spots**.

And under **Your Rating History** is the rating I just posted. I can **edit** it, and **delete** it. In testing, people couldn't find how to delete, so now you can also delete right from the rating pop-up."

## 7. Suggest a missing space · 0:30

"If a spot is missing, I tap **+**, then **Suggest a new space**. In testing, people couldn't find this, and a bug kept the form from opening. Now it's right here.

I'll pick a **building**, type a **name** and **description**, and tap **Submit Suggestion**. Other students vote on suggestions, so I'll tap **Helpful** on another student's suggestion.

Everything you've seen is saved in our Supabase database through our REST API."

## Transition · switch back to the slides

"That's Calvin Ratings. You heard 'in testing' a few times, so let's look at what our testers struggled with and what we changed."

---

## Left out on purpose

Mention these if someone asks, or if you have time:
- **Explore** (search, filters, sorting) and the **Map** with library floor plans.
- The Home filters (**Now Open**, **Quiet Spots**, **Top Rated**, **Trending**).
- Finding your building by location.
- Preferences (Anonymous Mode, push alerts).
- Deleting an account.
