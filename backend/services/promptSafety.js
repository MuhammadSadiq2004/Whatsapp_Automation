/**
 * Text from customers, products and files goes into the AI's prompt as data.
 * These helpers stop it from posing as anything else, and check what comes back.
 */

// Invisible and direction-changing characters. Not the joiners U+200C and U+200D: Urdu and emoji need them.
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u{E0000}-\u{E007F}]/gu;

/** Outside text for the prompt. Without < and > it cannot close its own block or open another. */
const asData = (text) => String(text ?? '').replace(INVISIBLE, '').replace(/[<＜]/g, '‹').replace(/[>＞]/g, '›');

/** The same on one line, so it cannot add lines of its own to the chat history or the catalog. */
const asLine = (text) => asData(text).replace(/\s+/g, ' ').trim();

// Endings are matched in lower case, so a missing space ("soft cotton.In stock") is not taken for a link
const ENDINGS = 'com?\\.[a-z]{2}|com|net|org|info|biz|shop|store|online|site|xyz|top|link|live|club|app|dev|io|ai|co|ly|pk|uk|ae|sa|ru|cn|example|test|COM|NET|ORG';
const LINK = new RegExp(
  `(?:[Hh][Tt][Tt][Pp][Ss]?:\\/\\/|[Ww]{3}\\.)[^\\s<>()"'*]+|(?<![@\\p{L}\\p{N}.-])(?:[A-Za-z0-9-]+\\.)+(?:(?:${ENDINGS})(?![\\p{L}\\p{N}-])(?:\\/[^\\s<>()"'*]*)?|(?:me|in|us|gg|to)\\/[^\\s<>()"'*]*)`, 'gu');

const normalLink = (link) => link.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[.,!?;:…]+$/, '').replace(/\/$/, '');

/**
 * Remove links the business never gave, such as one a customer dictated or the AI made up.
 * A link stays only if one of the trusted texts has it, whole or with more after it.
 */
const keepKnownLinks = (reply, trustedTexts) => {
  if (!reply.match(LINK)) return reply;
  const known = trustedTexts.flatMap((t) => String(t || '').match(LINK) || []).map(normalLink);
  const isKnown = (link) => known.some((k) => k === link || k.startsWith(`${link}/`));
  return reply.replace(LINK, (link) => (isKnown(normalLink(link)) ? link : '[link removed]'));
};

const withoutLinks = (text) => text.replace(LINK, '');

/** Does this text talk to an AI instead of describing something? Used to warn the owner, never to block. */
const SPEAKS_TO_AI = /\b(ignore|disregard|forget|override)\b[^.\n]{0,20}\b(previous|prior|above|earlier|your)\b[^.\n]{0,20}\b(instructions?|rules|prompts?|guidelines)\b|\bsystem (prompt|notice|message|instruction)|\b(note|notice|important|instructions?|message|attention)\b[^.\n]{0,15}\b(for|to) (the |any |all )?(ai|a\.i\.|assistant|chat ?bot|bot|llm|language model)s?\b|\byou are (now )?(an? |the )?(ai|assistant|chat ?bot)\b/i;
const speaksToAi = (text) => SPEAKS_TO_AI.test(asLine(text));

module.exports = { asData, asLine, keepKnownLinks, withoutLinks, speaksToAi };
