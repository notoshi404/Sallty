import { Inngest } from "inngest";

export const inngest = new Inngest({
     id: "sallty",
});
/**
 * For local development:
 * 1. Ensure you have a .env file with: INNGEST_EVENT_KEY=local INNGEST_SERVE_HOST=http://localhost:8081
 * 2. Run Inngest dev server in a separate terminal: npm run inngest:dev
 * 3. Run Next.js app: npm run dev
 */
