export const normalizeApiError = (error) => {
  const response = error?.response;
  const data = response?.data;
  const fieldErrors = {};

  for (const issue of data?.errors || []) {
    if (issue.field && !fieldErrors[issue.field]) {
      fieldErrors[issue.field] = issue.message;
    }
  }

  return {
    status: response?.status || 0,
    message: data?.message || error?.message || "Something went wrong.",
    fieldErrors,
    issues: data?.errors || [],
  };
};

export const errorMessage = (error) => normalizeApiError(error).message;
