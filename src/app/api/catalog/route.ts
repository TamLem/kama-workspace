import { createEndpoint } from "@farm.js/core/api";
import { catalog } from "@/lib/catalog";

export const GET = createEndpoint({ method: "GET" }, async () => catalog);
