import { systemClock } from "../../core/clock";
import { mongoTransactions } from "../../core/transactions";
import { mongoUserAccess } from "../../core/users";
import { TodoController } from "./controller";
import { todoRoutes } from "./routes";
import { MongoTodoRepository } from "./todo.repository";
import { TodoService } from "./todo.service";

export function createTodosRouter() {
  const repository = new MongoTodoRepository();
  const service = new TodoService(
    repository,
    mongoUserAccess,
    mongoTransactions,
    systemClock,
  );
  const controller = new TodoController(service);
  return todoRoutes(controller);
}

export { todoModels } from "./models";
export { todoPaths, todoSchemas } from "./openapi";
