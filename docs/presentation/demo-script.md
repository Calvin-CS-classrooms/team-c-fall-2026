# Calvin Ratings – Live Demo Script

About **4½ minutes**. Two people: the **operator** holds the phone (mirrored to the screen), the **narrator** talks. Lines marked *(skip if short on time)* can be dropped to get back to 4 minutes.

In each step, **Do** is what the operator taps, and **Say** is what the narrator says.

## Before the talk (15 minutes ahead)

- [ ] Laptop: start the server (`cd server; npm start`), then Expo (`cd client; npx expo start --clear`).
- [ ] Phone on **eduroam**, Expo Go open, app loaded from the new QR code. Turn on Do Not Disturb.
- [ ] Phone mirrored to the projector, and screen brightness up.
- [ ] Logged **out**, so the demo starts on the Log In screen.
- [ ] Have a **demo account** that already exists (in case the sign-up email is slow), and a Calvin email that has **no account yet** if you want to show sign-up live. Check your inbox is open on the laptop.
- [ ] Someone else posted a few ratings in Hekman today, so the live feed and reviews aren't empty, and at least one has a comment.
- [ ] Location permission for Expo Go is on, and you're presenting in a campus building.
- [ ] Rehearse once in the actual room.

**If something stalls:** say "the campus Wi-Fi is taking a moment", go on to the next step, and come back. Keep screenshots of each step as a backup.

---

## 1. Accounts · 0:30

**Do:** On Log In, tap **New here? Create an account**. Fill in first name, the Calvin username, and a password. Point at the **@calvin.edu** after the field. Tap **Create Account**.

**Say:** "Only Calvin students can use the app. You type just your username, and the app adds @calvin.edu. Testers kept typing the whole address, so we changed that. Supabase stores the password as a hash and emails us a six-digit code."

**Do:** Type the code from the email, then tap **Confirm**. *(If the email is slow: tap **Back to Log In** and log in with the demo account instead, saying "we made one earlier".)*

**Say:** "Confirming the code logs us straight in."

## 2. Home · 0:45

**Do:** Tap the **?** in the top right and swipe through two or three tips, then close it.

**Say:** "In testing, people missed the live feed and the plus button, so we added this short walkthrough."

**Do:** Tap the **Now Open** and **Quiet Spots** filter chips, then tap **Clear**. *(Optional: also show **Top Rated** and **Trending**.)*

**Say:** "These filters combine, so you can ask for spaces that are open now and quiet."

**Do:** Swipe the **Popular On-Campus Today** carousel. *(skip if short on time)*

**Do:** Show the location banner, **Finding your building…**, and point at the floor buttons. *(skip if short on time)*

**Say:** "With location on, the app finds the building you're in and asks which floor, because GPS can't tell floors apart."

**Do:** Scroll to the **Live Activity Feed** and tap the newest rating. In the pop-up, point at the like and dislike buttons and the comments, then close it.

**Say:** "The live feed shows the newest ratings across campus: how busy and how loud it was, and when."

**Do:** Scroll to **New Spot Suggestions**.

**Say:** "Below that are places students want added. We'll come back to those."

## 3. Ask Calvin · 0:30

**Do:** Tap the search bar and type **quiet study spot near the library**, then send it.

**Say:** "This is Ask Calvin, our Spot Finder. It reads live campus data on the phone: ratings, noise, crowds and building hours. Each pick explains why it was chosen."

**Do:** Type the follow-up **something quieter**, and send it.

**Say:** "Follow-ups refine the last answer instead of starting over. It doesn't use an AI model, so it's free and predictable."

**Do:** Tap one of the picks. It opens that building. *(Or continue to step 4 from Explore.)*

## 4. Explore, Map and a building · 0:50

**Do:** Open the **Explore** tab. Type **Hekman** in **Search spaces or buildings**, then clear it. Tap the **Quiet** and **Open now** chips, then switch the sort between **Least busy** and **Best rated**.

**Say:** "Explore is for comparing every space on campus. You can search, filter, and sort by least busy, best rated or most reviewed."

**Do:** Open the **Map** tab. Show the campus map, then tap a **Hekman Library** floor plan. *(skip if short on time)*

**Say:** "The map shows where buildings are, and the library floor plans show where each study area is."

**Do:** Go back to Explore and tap the **Hekman Library** heading.

**Say:** "Each building page shows whether it's open now and its hours for the week, the building's overall rating, and its spaces floor by floor."

**Do:** On one space, open its details, then tap **See reviews**.

**Say:** "Every space has its reviews, and what it offers, like outlets or whiteboards."

## 5. Rate a space · 0:45

**Do:** Tap **+** (the **Add** tab). Point at the two choices, then tap **Rate a space**.

**Say:** "Testers expected plus to add a new spot, so now it offers both: rate a space, or suggest one."

**Do:** Pick **Hekman Library** and a floor or area. Set the stars, then drag the **Crowd Rating** slider and pick a **Noise Level**. Type a title, for example **Quiet after lunch**, and a tip. Show **When were you here?**, turn on **Post anonymously**, and submit.

**Say:** "A rating has stars, how crowded it is, how loud it is, an optional title and tip, and when you were there. The slider moves in ten percent steps, because testers found it too sensitive. We'll post this one anonymously."

**Do:** Point at the **green check**.

**Say:** "Testers weren't sure their rating went through, so now there's a confirmation."

## 6. React to a rating · 0:25

**Do:** On Home, tap another student's rating in the live feed. Tap **like**, then type a comment and tap **Post**. Show that the comment can also be anonymous.

**Say:** "Students can like or dislike a rating, and reply with a comment, anonymously too. You can edit or delete your own comments later."

## 7. Profile · 0:40

**Do:** Open **Profile**. Point at the account card and the score card (**Ratings Submitted**, **Helpful Votes**).

**Say:** "Your profile tracks how much you've helped. The more you rate, the higher your rank goes."

**Do:** Under **Your Rating History**, tap the edit button on the rating you just made. Change the stars or the crowd level and save it. Point at **· Edited**, then tap the delete button and confirm.

**Say:** "Things change, so you can edit a rating later, and it shows it was edited. You can also delete it."

**Do:** Scroll to **Preferences** and point at **Geolocation**, **Anonymous Mode** and **Capacity Push Alerts**. *(Don't tap Delete Account.)*

**Say:** "Anonymous Mode makes every rating anonymous by default. Push alerts are planned; the switch is there, but nothing sends them yet."

## 8. Favorites and suggestions · 0:35

**Do:** Go back to Hekman Library and tap the **bookmark** on a space. Open **Profile** and show it under **Pinned Favorite Spots**.

**Say:** "Bookmark a space, and it's pinned on your profile under its building."

**Do:** Tap **+**, then **Suggest a new space**. Pick a **Building**, type a **Space name** such as **North Hall basement lobby**, add a description, and tap **Submit Suggestion**.

**Say:** "If a spot is missing, students can suggest it."

**Do:** On **Community Suggestions**, tap **Helpful** on someone else's suggestion. Point at a **Now Official** one if there is one.

**Say:** "Other students vote on suggestions, so the app keeps up with campus. Everything you've seen is saved in our Supabase database through our REST API."

**Do:** Hand back to the slides.

---

## Feature checklist

Every feature the demo touches, with its step number:

| Feature | Step |
|---|---|
| Calvin-only sign-up, emailed code, log in | 1 |
| Walkthrough (?) | 2 |
| Home filters: Now Open, Quiet Spots, Trending, Top Rated | 2 |
| Popular On-Campus Today carousel | 2 |
| Building detection by location, pick your floor | 2 |
| Live Activity Feed and rating pop-up | 2 |
| New Spot Suggestions on Home | 2 |
| Ask Calvin Spot Finder and follow-ups | 3 |
| Explore: search, filters, sort | 4 |
| Campus map and library floor plans | 4 |
| Building page: open now, weekly hours, overall rating, spaces by floor | 4 |
| Space details and reviews | 4 |
| + menu: rate or suggest | 5 |
| Rating: stars, crowd slider, noise, title, tip, visit time, anonymous | 5 |
| Green check confirmation | 5 |
| Likes, dislikes and comments (anonymous, editable) | 6 |
| Profile score card | 7 |
| Edit and delete your rating | 7 |
| Preferences: Geolocation, Anonymous Mode, Capacity Push Alerts | 7 |
| Favorites (bookmark, pinned on Profile) | 8 |
| Suggest a space, vote Helpful / Not helpful | 8 |
| Log Out, Delete Account | Not shown (mention if asked) |
