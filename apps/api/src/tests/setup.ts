process.env.MONGOMS_IP = "127.0.0.1";
// A fake key, so tests never read this machine's Claude sign-in or spend with it.
process.env.ANTHROPIC_API_KEY = "test-key-not-real";
// Blank, so dotenv never fills in a real Gemini key from apps/api/.env.
process.env.GEMINI_API_KEY = "";
