/** The web half. PenguinHarness compiles this file; the renderer is bundled beside it. */
import { Bind, Module } from "@prismshadow/penguin-core/kernel";
import { offer } from "./offer.js";
import { replies } from "./reply.gen.js";

@Module({
  contributes: {
    "WebAppModule.serverModules": [{ id: "agent-canvas.server", module: "AgentCanvasModule" }],
    "ChatModule.replyRenderers": [{ id: "agent-canvas.replies", order: 50 }],
    "ChatModule.pluginOffers": [
      { id: "agent-canvas.offer", order: 50, plugin: "agent-canvas", skill: "agent-canvas" },
    ],
  },
})
export class AgentCanvasWebModule {
  @Bind("agent-canvas.replies") replies = replies;
  @Bind("agent-canvas.offer") offer = offer;
}

export default { modules: [AgentCanvasWebModule] };
