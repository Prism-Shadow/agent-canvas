/** The web half. PenguinHarness compiles this file; the renderer is bundled beside it. */
import { Bind, Module } from "@prismshadow/penguin-core/kernel";
import { replies } from "./reply.gen.js";

@Module({
  contributes: {
    "WebAppModule.serverModules": [{ id: "agent-canvas.server", module: "AgentCanvasModule" }],
    "ChatModule.replyRenderers": [{ id: "agent-canvas.replies", order: 50 }],
  },
})
export class AgentCanvasWebModule {
  @Bind("agent-canvas.replies") replies = replies;
}

export default { modules: [AgentCanvasWebModule] };
