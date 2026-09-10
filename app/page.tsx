import { getSession } from "@/lib/auth";
import { LandingPage } from "./components/LandingPage";

export default async function HomePage() {
     const session = await getSession();
     return <LandingPage session={session} />;
}
