# Calvin Ratings REST API

Base URL (local development): `http://localhost:3000/api`

All endpoints return JSON. `GET` endpoints read data; the `POST`, `PATCH`, and `DELETE` endpoints listed under each resource write or modify data. CORS allows only the Expo web client at `http://localhost:8081`.

**Writes need a login.** Every `POST`, `PATCH` and `DELETE` outside `/auth` needs the access token from [signing up or logging in](#accounts), sent as `Authorization: Bearer <accessToken>`. The server takes the student from the token, never from the request body, and students can only change their own ratings, favorites and account. Without a valid token the server answers `401` `{ "error": "Please log in first." }`; changing someone else's data gives `403`.

## Architecture

```text
routes/            HTTP only: parse params, validate requests, map results to status codes
  -> services/campus-service.js   business logic: derive metrics, nest related rows
  -> services/auth-service.js     sign-up, log-in and token checks (Supabase Auth)
    -> data/index.js              picks the repository
      -> data/supabase-repository.js   queries Supabase (supabase-js): what the server always uses
      -> data/mock-repository.js       in-memory copy of server/data-mock/*.js: tests only
middleware/require-auth.js        checks the access token on writes and sets req.user
```

The running server always uses Supabase. The mock repository returns the same row shapes and is used only by the Jest tests (`USE_MOCK_DATA=true` in `jest.setup.js`; the setting is ignored outside tests). The schema is in [`supabase/schema.sql`](../supabase/schema.sql) and the diagram in [`DatabaseDesign.jpg`](DatabaseDesign.jpg).

## Errors

| Status | When | Body |
|---|---|---|
| `400` | A request contains invalid input, such as an invalid rating ID, space ID, star rating, crowd rating, noise level, description type, or anonymous flag | `{ "error": "<validation message>" }` |
| `401` | A write without a valid access token, a wrong password, or an expired session | `{ "error": "Please log in first." }` |
| `403` | Changing another student's rating, favorite or account, or logging in before confirming the email | `{ "error": "You can only change your own ratings." }` |
| `409` | Upvoting a rating twice, or removing an upvote you never gave | `{ "error": "You already upvoted this rating." }` |
| `404` | A single resource (`/locations/:id`, `/spaces/:id`) does not exist, or the path is unknown | `{ "error": "Location not found" }` / `{ "error": "Space not found" }` |
| `500` | An unexpected server or database error occurs | `{ "error": "<database error message>" }` |

List endpoints filtered by an id that matches nothing return `200` with `[]`, not `404`.

## Derived space metrics

Every space returned by `/locations` and `/spaces` includes three fields computed from its ratings by the business logic layer. Values stored on the row are always overwritten.

| Field | Rule | With no ratings |
|---|---|---|
| `overallRating` | Average of `numStars`, rounded to 1 decimal | `0` |
| `crowdRating` | `crowdRating` of the most recent rating (0–100) | `0` |
| `currentNoiseLevel` | `perceivedNoise` of the most recent rating | `null` |

Noise levels are `whisper`, `lowBuzz`, `social`, `loud`.

## Locations

### `GET /locations`

Returns every location, each with its `floors` and enriched `spaces` nested inside.

### `GET /locations/:id`

Returns one location in the same shape, or `404`.

```json
{
  "id": 1,
  "name": "Prince Conference Center",
  "image": "prince-conference",
  "description": "A modern conference and event venue...",
  "numFloors": 3,
  "numSpaces": 24,
  "hours": { "openingTime": "07:00", "closingTime": "22:00" },
  "latitude": 42.9303623,
  "longitude": -85.5821382,
  "weeklyHours": [
    { "dayOfWeek": 1, "opensAt": "07:00", "closesAt": "01:00" },
    { "dayOfWeek": 6, "opensAt": "07:30", "closesAt": "20:00" }
  ],
  "floors": [
    {
      "id": 1,
      "locationId": 1,
      "name": "Grand Atrium",
      "noiseLevel": "social"
    }
  ],
  "spaces": [
    {
      "id": 1,
      "locationId": 1,
      "categoryId": 4,
      "floorId": 1,
      "name": "Prince Grand Atrium",
      "description": "Open seating beneath the glass roof...",
      "noiseLevel": "social",
      "spotSuggestionId": null,
      "overallRating": 0,
      "crowdRating": 0,
      "currentNoiseLevel": null
    }
  ]
}
```

`image` is a key the client maps to a bundled image (see `client/src/services/locations-api.ts`).

`weeklyHours` lists when students can get in with their ID card, from the `locationHours` table: one entry per opening period, with `dayOfWeek` from `0` (Sunday) to `6` (Saturday). A day can have several periods. A `closesAt` at or before `opensAt` runs past midnight into the next day, so `07:00`–`01:00` on Monday covers early Tuesday morning. A day with no entries is closed. An empty list means the building's hours aren't known; the app then treats it as open.

`latitude` and `longitude` are the building's centre (from OpenStreetMap), used by the app to detect which building the student is in. They are missing when unknown. The student's own position is never sent to the server.

## Spaces

| Endpoint | Returns |
|---|---|
| `GET /spaces` | Every space, with derived metrics |
| `GET /spaces/:id` | One space with derived metrics, or `404` |
| `GET /spaces/location/:locationId` | Spaces at one location, with derived metrics (`[]` if none) |

## Ratings

| Endpoint | Returns |
|---|---|
| `GET /ratings` | Every rating |
| `GET /ratings/space/:spaceId` | Ratings for one space (`[]` if none) |

Example rating:

```json
{
  "id": 1,
  "userId": 1,
  "spaceId": 6,
  "createdAt": "2026-11-12T20:28:43.651Z",
  "numStars": 5,
  "crowdRating": 15,
  "perceivedNoise": "whisper",
  "description": "The quiet floor was completely empty this afternoon.",
  "numUpvotes": 8,
  "isAnonymous": false,
  "title": "Empty quiet floor",
  "visitedAt": "2026-11-12T20:28:43.651Z",
  "editedAt": null,
  "authorName": "Emma K."
}
```

`title` is an optional headline (up to 60 characters) shown in the live feed; `null` when the student left it blank. `visitedAt` is the time the rating describes: the same as `createdAt` for a rating about now, or earlier the same day. Older ratings may have `visitedAt: null`, which means the same as `createdAt`. `editedAt` is when the author last edited the rating, or `null` if they never did; the app shows "Edited" when it is set. A space's live crowd and noise come from the rating with the latest `visitedAt`.

`userId` is `null` when the author has deleted their account. `isAnonymous: true` means the app hides the author's name. `authorName` is the author's first name and last initial, added by the server to `GET /ratings` and `GET /ratings/space/:spaceId`; it is `null` for anonymous ratings and deleted accounts. Emails are never included.

`numUpvotes` is the number of likes, `numDownvotes` the number of dislikes and `numComments` the number of comments (see [Likes and dislikes](#likes-and-dislikes) and [Comments](#comments)). The app adds `myVote` (1, -1 or 0) to each rating it holds, from `GET /ratings/votes/mine`, so the like and dislike buttons show how the signed-in student voted; the server doesn't send it.

## Ratings: writing

| Endpoint | Body | Returns |
|---|---|---|
| `POST /ratings` | `{ "spaceId", "numStars", "crowdRating", "perceivedNoise", "description"?, "isAnonymous"?, "title"?, "visitedAt"? }` | `201` with the saved rating (including its new `id` and `createdAt`) |
| `PATCH /ratings/:id` | Any of `numStars`, `crowdRating`, `perceivedNoise`, `description`, `title`, `visitedAt`, `isAnonymous`, e.g. `{ "numStars": 3, "title": "Got busy" }` | The updated rating. Your own ratings only (`403` otherwise) |
| `DELETE /ratings/:id` | none | `204`. Your own ratings only (`403` otherwise, `404` if it doesn't exist) |

All three need a login. The rating's `userId` is the logged-in student; a `userId` in the body is ignored.

### Likes and dislikes

| Endpoint | Body | Returns |
|---|---|---|
| `PUT /ratings/:id/vote` | `{ "vote": 1 }` (like), `-1` (dislike) or `0` (remove your vote) | The rating with its new `numUpvotes` (likes) and `numDownvotes` (dislikes) |
| `GET /ratings/votes/mine` | none | `[{ "ratingId", "userId", "vote", "createdAt" }]`: the logged-in student's votes |

Both need a login. Each student has at most one vote per rating, including their own: liking a rating you disliked switches your vote. A vote other than 1, -1 or 0 gives `400`; an unknown rating gives `404`. The counts are recounted from the `ratingVotes` rows after every change.

### Rating upvotes (older)

These still work, and count as likes:

| Endpoint | Body | Returns |
|---|---|---|
| `POST /ratings/:id/upvote` | none | The rating with its new `numUpvotes` |
| `DELETE /ratings/:id/upvote` | none | The rating with its new `numUpvotes` |

All three need a login. Any student may upvote any rating, **including their own**, but only once per rating: the `ratingVotes` table's composite primary key (`ratingId`, `userId`) enforces it. A second `POST` gives `409` `{ "error": "You already upvoted this rating." }`, and a `DELETE` when you hadn't upvoted gives `409` `{ "error": "You haven't upvoted this rating." }`. An unknown rating gives `404`.

### Comments

| Endpoint | Body | Returns |
|---|---|---|
| `GET /ratings/:id/comments` | none | The rating's comments, oldest first |
| `POST /ratings/:id/comments` | `{ "body", "isAnonymous"? }` | `201` with the new comment |
| `PATCH /comments/:id` | `{ "body"?, "isAnonymous"? }` | The changed comment. Your own comments only (`403` otherwise). A new `body` sets `editedAt` |
| `DELETE /comments/:id` | none | `204`. Your own comments only. The comment is hidden (its `deletedAt` is set), not removed |
| `PUT /comments/:id/vote` | `{ "vote": 1 }`, `-1` or `0` | The comment with its new counts |

All need a login. A comment is `{ "id", "ratingId", "userId", "body", "isAnonymous", "createdAt", "editedAt", "numUpvotes", "numDownvotes", "authorName", "isMine", "myVote" }`. `authorName` is `null` for anonymous comments, and `userId` is `null` for anonymous comments by someone else. `body` is 1 to 500 characters (`400` otherwise).

### Rating validation

`POST /ratings` validates incoming rating data before it is passed to the service or data layer. Invalid client input returns `400 Bad Request` instead of being treated as an internal server or database failure.

The following rules are enforced:

- `spaceId` must be a positive integer.
- `numStars` must be an integer between `1` and `5`.
- `crowdRating` must be an integer between `0` and `100`.
- `perceivedNoise` must be one of:
  - `whisper`
  - `lowBuzz`
  - `social`
  - `loud`
- `description`, when provided, must be a string.
- `isAnonymous`, when provided, must be a boolean.
- `title`, when provided, must be a string of at most 60 characters. It is trimmed, and a blank title is saved as `null`.
- `visitedAt`, when provided, must be an ISO date-time no more than 2 minutes in the future and no more than 24 hours ago. When it is left out, it is set to `createdAt`.

`PATCH /ratings/:id` checks each field it is sent by the same rules, and also:

- At least one of those fields must be sent. `spaceId` can't change (`400`): delete the rating and rate the other space instead.
- `title`, `description` and `visitedAt` may be `null`: `null` clears the title or tip, and a `null` `visitedAt` resets the visit to `createdAt`.
- A new `visitedAt` must be no later than `createdAt` and no more than 24 hours before it. The visit time can only change while the rating is less than 24 hours old; after that, sending its current value is fine but a different one gives `400`.
- Changing anything other than `isAnonymous` sets `editedAt` to now.

Invalid path parameters are also rejected before reaching the service or database layer.

For example:

```text
GET /ratings/space/abc
```

returns:

```json
{
  "error": "spaceId must be a positive integer"
}
```

with status `400`.

Similarly:

```text
DELETE /ratings/abc
```

returns:

```json
{
  "error": "id must be a positive integer"
}
```

with status `400`.

Example invalid rating:

```json
{
  "spaceId": 6,
  "numStars": 8,
  "crowdRating": 50,
  "perceivedNoise": "social",
  "description": "Test rating"
}
```

returns:

```json
{
  "error": "numStars must be an integer between 1 and 5"
}
```

with status `400`.

These validation rules are covered by automated REST endpoint tests in `server/tests/endpoints.test.js`.

## Favorites

`GET /favorites/user/:userId` returns that user's saved spaces as `{ "userId", "spaceId", "createdAt" }` rows (`[]` if none).

| Endpoint | Body | Returns |
|---|---|---|
| `POST /favorites` | `{ "spaceId" }` | `201` with the saved favorite, for the logged-in student |
| `DELETE /favorites/:userId/:spaceId` | none | `204`. `:userId` must be the logged-in student (`403` otherwise) |

## Suggestions

`GET /suggestions` lists every suggestion, newest first.

`POST /suggestions` saves a space suggestion from the logged-in student:

```json
{
  "locationId": 1,
  "name": "New Study Space",
  "description": "A quiet study area",
  "type": "addition"
}
```

`type` is `addition` or `removal`; `name` is required and `description` is optional.

A successful request returns `201` with the saved suggestion; invalid input returns `400`.

`DELETE /suggestions/:id` deletes one of the logged-in student's own suggestions, along with its votes. It returns `204`, or `403` for someone else's suggestion and `404` if there's no such suggestion.

## Users

| Endpoint | Body | Returns |
|---|---|---|
| `GET /users/me` | none | The logged-in student's account |
| `PATCH /users/:id` | Any of `firstName`, `lastName`, `isAnonymous`, `hasLocationAccess`, `allowsNotifications`, e.g. `{ "allowsNotifications": true }` | The updated user. `:id` must be the logged-in student (`403` otherwise); other fields give `400` |

`PATCH /users/:id` is how preference changes reach the database. The client maps `anonymousMode` to `isAnonymous` and `capacityAlerts` to `allowsNotifications`.

## Notifications

`GET /notifications/user/:userId` returns that user's notifications (`[]` if none):

```json
{
  "id": 1,
  "userId": 1,
  "spaceId": 6,
  "createdAt": "2026-11-12T19:58:43.651Z",
  "message": "Van Reken Quiet Floor just opened up.",
  "type": "openSpot",
  "isRead": false
}
```

`type` is one of `openSpot`, `suggestionApproved`, `systemNotification`.

## Reference data

| Endpoint | Returns |
|---|---|
| `GET /reference/amenities` | `[{ "id", "name" }]`, e.g. Wi-Fi, Outlets |
| `GET /reference/categories` | `[{ "id", "name" }]`: study, social, athletics, events |

## Accounts

Accounts live in Supabase Auth, which stores each password as a bcrypt hash; the server never stores or logs passwords. Each account is linked to a row in the `users` table (`users.authId`), which ratings, favorites and suggestions point to. Setup steps for the Supabase project are in [`supabase-auth.md`](supabase-auth.md).

Signing up takes two steps: `POST /auth/signup` emails a code, and `POST /auth/verify` checks it, creates the `users` row and logs the student in.

### `POST /auth/signup`

```json
{
  "firstName": "Jane",
  "lastName": "Doe",
  "email": "jane.doe@calvin.edu",
  "password": "at least 8 characters"
}
```

`lastName` is optional. The email is trimmed and lower-cased; it must end in `@calvin.edu`. Passwords are 8-72 characters. Signing up again before entering the code sends a new code.

| Status | When | Body |
|---|---|---|
| `201` | Code sent | `{ "email": "jane.doe@calvin.edu", "message": "We sent a code to jane.doe@calvin.edu. ..." }` |
| `400` | Invalid input, or Supabase says the password is too weak | `{ "error": "Please use your @calvin.edu email.", "field": "email" }` |
| `409` | The email already has a confirmed account | `{ "error": "An account with this email already exists. Try logging in instead.", "field": "email" }` |
| `429` | Too many emails sent recently | `{ "error": "..." }` |
| `503` | Supabase can't send to this address, or sign-ups are disabled | `{ "error": "..." }` |

### `POST /auth/verify`

Body `{ "email", "code" }`. A correct code confirms the account and returns `200`:

```json
{
  "user": { "id": 12, "firstName": "Jane", "email": "jane.doe@calvin.edu", "isVerified": true, "...": "..." },
  "session": { "accessToken": "...", "refreshToken": "...", "expiresAt": 1765000000 }
}
```

A wrong or expired code returns `400` with `"field": "code"`. If a `users` row with the same email already exists (added before sign-up was real), it is linked to the account instead of adding a second row.

### `POST /auth/resend`

Body `{ "email" }`. Emails a new code (`200`). `409` if the account is already confirmed; `429` when rate limited.

### `POST /auth/login`

Body `{ "email", "password" }`. Returns `200` with `{ user, session }` like `/auth/verify`. A wrong email or password returns `401` `{ "error": "Email or password is incorrect." }`; an account that hasn't entered its code yet returns `403` with `"field": "code"`.

### `POST /auth/refresh`

Body `{ "refreshToken" }`. Access tokens expire after an hour; this returns a new `{ user, session }`. `401` when the refresh token is used up or unknown, meaning the student must log in again.

## Client sync behavior

When the server is reachable, the client applies account-side changes to local state immediately using an optimistic update, then persists them through the write endpoints above.

If a write fails, the client reverts the local change and shows the user a dismissible error banner.

When the server is unreachable, writes fail and are rolled back; there is no offline log-in.

## Known gaps

- `POST /ratings` now validates incoming rating data and returns `400 Bad Request` for malformed input such as invalid IDs, star ratings, crowd ratings, noise levels, description types, or anonymous-rating flags.
- Invalid rating and rating-space path parameters are rejected before they reach the service or database layer.
- `/favorites` and `/suggestions` validate their ids, `name` and `type`.
- The client still bundles its own copy of the campus data as a fallback when the server can't be reached.
