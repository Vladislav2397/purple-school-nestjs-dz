import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export enum Role {
  Admin = 'admin',
  User = 'user',
}

@Schema({
  collection: 'users',
  timestamps: true,
  versionKey: false,
})
export class User {
  @Prop({
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  })
  email: string;

  // Хранится bcrypt-хеш; из базы читается только по явному select('+password')
  @Prop({ type: String, required: true, select: false })
  password: string;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  phone: string;

  @Prop({ type: String, enum: Role, required: true, default: Role.User })
  role: Role;
}

export type UserDocument = HydratedDocument<User>;

export const UserSchema = SchemaFactory.createForClass(User);

// Хеш пароля не попадает в ответы API
UserSchema.set('toJSON', {
  transform: (_doc, ret: Partial<User>) => {
    delete ret.password;
    return ret;
  },
});
