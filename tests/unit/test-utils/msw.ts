import { setupServer } from "msw/node";
import { handlers } from "@/lib/mock/handlers";

/** Shared MSW server instance for unit tests. */
export const server = setupServer(...handlers);
