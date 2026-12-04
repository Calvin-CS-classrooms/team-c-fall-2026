// Selects the data source for the server: in-memory mock data or live Supabase.
//
// The running server always uses Supabase, so accounts, ratings, favorites and
// suggestions are saved for real. Mock data is only for the automated tests:
// USE_MOCK_DATA=true is honoured only when NODE_ENV is "test" (Jest sets it).

const requested = process.env.USE_MOCK_DATA === "true";
const USE_MOCK_DATA = requested && process.env.NODE_ENV === "test";

if (requested && !USE_MOCK_DATA) {
  console.warn("USE_MOCK_DATA is ignored outside the tests; the server uses Supabase.");
}

module.exports = { USE_MOCK_DATA };
