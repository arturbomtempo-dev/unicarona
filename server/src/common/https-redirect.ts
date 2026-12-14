import type { NextFunction, Request, Response } from 'express';

const EXEMPT_PATHS = ['/api/health'];

export function shouldRedirectToHttps(
    forwardedProto: string | undefined,
    isProduction: boolean,
    path = ''
): boolean {
    if (!isProduction || EXEMPT_PATHS.includes(path)) {
        return false;
    }

    return forwardedProto?.split(',')[0]?.trim() !== 'https';
}

export function httpsRedirect(isProduction: boolean) {
    return (req: Request, res: Response, next: NextFunction): void => {
        const proto = req.headers['x-forwarded-proto'] as string | undefined;

        if (shouldRedirectToHttps(proto, isProduction, req.path)) {
            res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
            return;
        }

        next();
    };
}
