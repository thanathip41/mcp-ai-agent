import { 
    Model, 
    Blueprint, 
    Column, 
    HasMany, 
    BelongsTo 
} from 'tspace-mysql';
import { Conversation } from './Conversation';

class Message extends Model {

  protected boot () {
    this.useUUID();
    this.useTimestamp();
  }

  @Column(() => Blueprint.int().primary().autoIncrement()) 
  public id !: number; 

  @Column(() => Blueprint.char(36).notNull().unique()) 
  public uuid !: string; 

  @Column(() => Blueprint.int().unsigned().notNull().foreign({ on : () => Conversation })) 
  public conversation_id !: number; 

  @Column(() => Blueprint.enum('user','assistant','system','tool').notNull()) 
  public role !: 'user' | 'assistant' | 'system' | 'tool'; 

  @Column(() => Blueprint.text().null()) 
  public content !: string; 

  @Column(() => Blueprint.json().null()) 
  public tool_calls !: string | null; 

  @Column(() => Blueprint.json().null()) 
  public token_usage !: string | null; 

  @Column(() => Blueprint.timestamp().null()) 
  public created_at !: Date | null; 

  @Column(() => Blueprint.timestamp().null()) 
  public updated_at !: Date | null; 

  @BelongsTo({ name: 'conversation', model: () => Conversation }) 
  public conversation !: Conversation; 

}

export { Message }
export default Message