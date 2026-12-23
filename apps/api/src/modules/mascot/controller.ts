import { Request, Response } from "express";
import { MascotService } from "./mascot.service";

export class MascotController {
  constructor(private mascot: MascotService) {}

  parse = async (req: Request, res: Response) => {
    res.json(await this.mascot.parse(req.user!.id, req.body));
  };
  icons = async (req: Request, res: Response) => {
    res.json(await this.mascot.icons(req.user!.id, req.body));
  };
}
