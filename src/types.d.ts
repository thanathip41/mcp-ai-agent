import { ContextExtensions , T } from 'tspace-spear';
import { app } from "./index"
import { AgentManager } from './core/AgentManager';

type User = {
  id: number;
  username: string;
}

declare module "tspace-spear" {
  interface ContextExtensions {
    user ?: User;
    decorate : {
      agent: AgentManager
    }
  }
}