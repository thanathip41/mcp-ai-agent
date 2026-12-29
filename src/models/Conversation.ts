import { 
    Model, 
    Blueprint, 
    Column, 
    HasMany, 
    BelongsTo 
} from 'tspace-mysql';
import { Message } from './Message';
import User from './User';

class Conversation extends Model {

  protected boot () {
    this.useUUID();
    this.useTimestamp();
  }

  @Column(() => Blueprint.int().primary().autoIncrement()) 
  public id !: number; 

  @Column(() => Blueprint.char(36).notNull().unique()) 
  public uuid !: string; 

  @Column(() => Blueprint.int().notNull().foreign({ on : () => User })) 
  public user_id !: number; 

  @Column(() => Blueprint.varchar(255).notNull().default('New chat')) 
  public title !: string; 

  @Column(() => Blueprint.timestamp().null()) 
  public created_at !: Date | null; 

  @Column(() => Blueprint.timestamp().null()) 
  public updated_at !: Date | null; 

  @HasMany({ name: 'messages', model: () => Message }) 
  public messages !: Message[]; 

  @BelongsTo({ name: 'user', model: () => User }) 
  public user !: User; 
}

export { Conversation }
export default Conversation