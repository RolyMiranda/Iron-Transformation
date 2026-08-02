import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import productsRouter from "./products";
import portfolioRouter from "./portfolio";
import quotesRouter from "./quotes";
import ordersRouter from "./orders";
import customersRouter from "./customers";
import adminRouter from "./admin";
import reviewsRouter from "./reviews";
import seoRouter from "./seo";
import socialRouter from "./social";
import analyticsRouter from "./analytics";
import heroRouter from "./hero";
import connectionsRouter from "./connections";
import chatRouter from "./chat";
import redirectsRouter from "./redirects";

const router: IRouter = Router();

router.use(heroRouter);
router.use(connectionsRouter);
router.use(chatRouter);
router.use(redirectsRouter);
router.use(healthRouter);
router.use(storageRouter);
router.use(productsRouter);
router.use(portfolioRouter);
router.use(quotesRouter);
router.use(ordersRouter);
router.use(customersRouter);
router.use(adminRouter);
router.use(reviewsRouter);
router.use(seoRouter);
router.use(socialRouter);
router.use(analyticsRouter);

export default router;
