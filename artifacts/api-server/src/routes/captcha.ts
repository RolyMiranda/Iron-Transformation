import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { createLocalCaptcha } from "../lib/localCaptcha";

const router: IRouter = Router();
const captchaChallengeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many captcha challenges. Please try again shortly." },
});

router.get("/captcha/challenge", captchaChallengeLimiter, (req, res): void => {
  const challenge = createLocalCaptcha();
  if (!challenge) {
    res.status(503).json({ error: "Captcha is not configured yet.", code: "CAPTCHA_NOT_CONFIGURED" });
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  res.json(challenge);
});

export default router;