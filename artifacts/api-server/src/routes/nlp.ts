import { Router, type IRouter } from "express";
import { ParseRuleBody, ParseRuleResponse } from "@workspace/api-zod";
import { parseRule } from "../lib/nlp";

const router: IRouter = Router();

router.post("/nlp/parse-rule", async (req, res): Promise<void> => {
  const body = ParseRuleBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const result = parseRule(body.data.text, body.data.tableIds ?? []);
  res.json(ParseRuleResponse.parse(result));
});

export default router;
