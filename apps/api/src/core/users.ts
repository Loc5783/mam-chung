import { ClientSession } from "mongoose";
import { userRepository } from "../modules/users/repository";
import { UserDocument } from "../modules/users/model";
import { AppError } from "../utils/AppError";
export type UserContext = { id: string; name: string; timezone: string };
export interface UserAccess {
  read(userId: string, session: ClientSession): Promise<UserContext>;
  /** Serializes writes of one user; call first in every write transaction. */
  lock(userId: string, session: ClientSession): Promise<UserContext>;
}
async function find(userId: string, session: ClientSession) {
  const user = await userRepository.byId(userId, session);
  if (!user) throw missing();
  return user;
}
const missing = () =>
  new AppError(404, "NOT_FOUND", "Không tìm thấy tài nguyên.");
const context = (user: UserDocument): UserContext => ({
  id: user.id as string,
  name: user.name,
  timezone: user.timezone,
});
export const mongoUserAccess: UserAccess = {
  async read(userId, session) {
    return context(await find(userId, session));
  },
  async lock(userId, session) {
    const user = await find(userId, session);
    if (!(await userRepository.touch(userId, user.securityVersion, session)))
      throw missing();
    return context(user);
  },
};
