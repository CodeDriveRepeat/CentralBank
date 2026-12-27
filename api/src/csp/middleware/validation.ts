import { Request, Response, NextFunction } from 'express';
import { ZodObject, ZodError } from 'zod';

export const validate = (schema: ZodObject) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'VALIDATION_FAILED',
          details: error.issues.map(e => ({
            path: e.path.join('.'),
            message: e.message
          }))
        });
        return;
      }
      res.status(500).json({ error: 'INTERNAL_VALIDATION_ERROR' });
    }
  };
};
