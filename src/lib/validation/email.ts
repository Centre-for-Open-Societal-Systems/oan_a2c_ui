/**
 * The longest email address the account service accepts. Keep in step with the
 * backend rule in oan_auth_service ("Email must not exceed 140 characters.").
 */
export const EMAIL_MAX_LENGTH = 140;

export const EMAIL_TOO_LONG_ERROR = `Email must not exceed ${EMAIL_MAX_LENGTH} characters.`;
