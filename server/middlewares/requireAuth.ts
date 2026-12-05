import { Request, Response, NextFunction } from "express";
import { pool } from "../db";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  // 1. Проверяем сессию (после логина + 2FA)
  const sessionToken = req.headers["x-session-token"] as string || req.cookies?.sessionToken;
  
  if (!sessionToken) {
    return res.status(401).json({ error: "Session required" });
  }

  try {
    const sessionResult = await pool.query(
      `SELECT u.id, u.login, u.role, u.is_active, s.expires_at 
       FROM user_sessions s 
       JOIN users u ON s.user_id = u.id 
       WHERE s.token = $1 AND s.expires_at > NOW()`,
      [sessionToken]
    );
    
    if (sessionResult.rows.length === 0) {
      return res.status(401).json({ error: "Invalid or expired session" });
    }

    const user = sessionResult.rows[0];
    
    if (!user.is_active) {
      return res.status(403).json({ error: "Account is blocked" });
    }

    (req as any).user = user;
    (req as any).role = user.role;
    (req as any).userId = user.id;
    
    return next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
