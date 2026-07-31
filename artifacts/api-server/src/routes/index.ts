import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import portfolioRouter from "./portfolio";
import quotesRouter from "./quotes";
import ordersRouter from "./orders";
import customersRouter from "./customers";
import adminRouter from "./admin";
import reviewsRouter from "./reviews";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(portfolioRouter);
router.use(quotesRouter);
router.use(ordersRouter);
router.use(customersRouter);
router.use(adminRouter);
router.use(reviewsRouter);

export default router;
