import { Request, Response } from "express";
import { TodoService } from "./todo.service";

export class TodoController {
  constructor(private readonly todos: TodoService) {}

  order = async (req: Request, res: Response) => {
    await this.todos.order(req.user!.id, req.body);
    res.sendStatus(204);
  };
  list = async (req: Request, res: Response) => {
    res.json(await this.todos.list(req.user!.id, req.query));
  };

  create = async (req: Request, res: Response) => {
    res.status(201).json(await this.todos.create(req.user!.id, req.body));
  };

  update = async (req: Request, res: Response) => {
    res.json(await this.todos.update(req.user!.id, req.params.id, req.body));
  };

  addTime = async (req: Request, res: Response) => {
    res.json(await this.todos.addTime(req.user!.id, req.params.id, req.body));
  };
  complete = async (req: Request, res: Response) => {
    res.json(await this.todos.complete(req.user!.id, req.params.id, req.body));
  };

  reopen = async (req: Request, res: Response) => {
    res.json(await this.todos.reopen(req.user!.id, req.params.id, req.body));
  };

  remove = async (req: Request, res: Response) => {
    await this.todos.remove(req.user!.id, req.params.id, req.body);
    res.sendStatus(204);
  };

  summary = async (req: Request, res: Response) => {
    res.json(await this.todos.summary(req.user!.id, req.query));
  };

  stats = async (req: Request, res: Response) => {
    res.json(await this.todos.stats(req.user!.id, req.query));
  };
}
