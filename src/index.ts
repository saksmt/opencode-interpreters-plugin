import server from "@/plugin.ts";
import { setup } from "@/v2/plugin.ts";

// biome-ignore lint/style/noDefaultExport: opencode plugin API
export default { id: "opencode-interpreters-plugin", server, setup };
