import {
  ellipsizeAddress,
  solAddressIsValid,
} from '../../../utils/accountUtils'

// The description with each address ellipsized and its first letter
// capitalized. A leading address keeps its case.
export const displayDescription = (description: string) => {
  const [firstWord] = description.trim().split(' ')
  const text = description
    .split(' ')
    .map((word) =>
      solAddressIsValid(word) ? ellipsizeAddress(word, { numChars: 4 }) : word,
    )
    .join(' ')
    .trim()
  if (solAddressIsValid(firstWord)) return text
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}
