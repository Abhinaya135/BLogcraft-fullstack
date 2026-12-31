export function validate({ body, params, query }) {
  return (req, res, next) => {
    const issues = [];
    req.validated = req.validated || {};

    for (const [location, schema] of Object.entries({ body, params, query })) {
      if (!schema) continue;
      const result = schema.safeParse(req[location]);
      if (!result.success) {
        issues.push(
          ...result.error.issues.map((issue) => ({
            location,
            field: issue.path.join("."),
            message: issue.message,
          }))
        );
      } else {
        req.validated[location] = result.data;
      }
    }

    if (issues.length > 0) {
      return res.status(400).json({
        error: "Validation failed",
        details: issues,
      });
    }

    next();
  };
}
