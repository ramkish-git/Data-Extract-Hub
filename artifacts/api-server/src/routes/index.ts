import { Router, type IRouter } from "express";
import healthRouter from "./health";
import catalogRouter from "./catalog";
import nlpRouter from "./nlp";
import extractsRouter from "./extracts";
import connectionsRouter from "./connections";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(catalogRouter);
router.use(nlpRouter);
router.use(extractsRouter);
router.use(connectionsRouter);
router.use(dashboardRouter);

export default router;
