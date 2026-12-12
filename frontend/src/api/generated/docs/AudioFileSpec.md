
# AudioFileSpec

音源データの技術情報

## Properties

Name | Type
------------ | -------------
`mediaType` | string
`sampleRate` | number
`bitDepth` | number
`channels` | number
`bitrate` | number

## Example

```typescript
import type { AudioFileSpec } from ''

// TODO: Update the object below with actual values
const example = {
  "mediaType": null,
  "sampleRate": null,
  "bitDepth": null,
  "channels": null,
  "bitrate": null,
} satisfies AudioFileSpec

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as AudioFileSpec
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


