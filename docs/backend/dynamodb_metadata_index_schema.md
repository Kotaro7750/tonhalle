# ドキュメントのスコープ
- メタデータ・検索インデックスのアクセスパターン
- ベーステーブルとインデックスのキー設計および投影
- 各アクセスパターンごとのクエリ方法
- アイテム種別ごとの保存属性

# アクセスパターン

| ユースケース | 操作 | 対応機能 |
|---|---|---|
| Artistの一覧 | Artistの配列をnameの昇順で取得する | GET /artists API |
| Artistの検索 | 文字列と前方一致するnameを持つArtistの配列をnameの昇順で取得する | アーティスト検索API |
| Artistの取得 | 指定したidを持つArtistを取得 | GET /artists/{id} API |
| Releaseの一覧 | Releaseと配下のname付きArtistCredit群の配列をtitleの昇順で取得する | GET /releases API |
| Artist指定によるReleaseの一覧 | 指定したArtist IdをArtistCreditに持つ、Releaseと配下のname付きArtistCredit群の配列をtitleの昇順で取得する | GET /releases API |
| Releaseの検索 | 文字列と前方一致するtitleを持つReleaseと配下のname付きArtistCredit群の配列をtitleの昇順で取得する | Release検索API |
| Releaseの取得 | 指定したidを持つReleaseと配下のname付きArtistCredit群、name付きArtistCredit付きの配下Track群を取得する | GET /releases/{id} API |
| Trackの取得 | 指定したidを持つTrackと配下のname付きArtistCredit群、配下のAudioFile群を取得する | GET /releases/{id}/tracks/{id} API |
| Trackの一覧 | Trackと配下のname付きArtistCredit群の配列をtitleの昇順で取得する | トラック一覧API |
| Artist指定によるTrackの一覧 | 指定したArtist IdをArtistCreditに持つ、Trackと配下のname付きArtistCredit群の配列をtitleの昇順で取得する | トラック一覧API |
| Trackの検索 | 文字列と前方一致するtitleを持つTrackと配下のname付きArtistCredit群の配列をtitleの昇順で取得する | トラック検索API |
| Release単位の登録 | Releaseと配下のArtistCredit群、ArtistCredit付きの配下Track群、その配下のAudioFile群、Release・Trackに関連するArtistを作成する | スキャン |


# ベーステーブルとインデックスのキー設計
## ベーステーブル

| アイテム種別 | PK | SK | GSIの更新 |
| --- | --- | --- | -- |
| Release本体 | `RELEASE#{releaseId}` | `META` | ListByNameIdx |
| ReleaseとArtistの関連 | `RELEASE#{releaseId}` | `ARTIST#{artistId}` | ListByNameIdx |
| Release内のTrack | `RELEASE#{releaseId}` | `TRACK#{trackId}` | ListByNameIdx |
| TrackとArtistの関連 | `TRACK#{trackId}` | `ARTIST#{artistId}` | ListByNameIdx |
| Track内のAudioFile | `TRACK#{trackId}` | `AUDIO#{audioFileId}` | - |
| AudioFileの所属 | `AUDIO#{audioFileId}` | `OWNER` | - |
| Artist本体 | `ARTIST#{artistId}` | `META` | ListByNameIdx |
| 書き込みマーカー | `WRITE` | `{writeId}` | - |


## ListByNameIdx GSI

| 投影元 | `ListByNameIdxPK` | `ListByNameIdxSK1` | `ListByNameIdxSK2` | 必要な投影属性 |
| --- | --- | --- | --- | --- |
| Release本体 | `RELEASE` | `title`の値 | Release ID | `title`・`releaseDate`・`artistCredits` |
| Release内のTrack | `TRACK` | `title`の値 | Track ID | `releaseId`・`title`・`discNumber`・`trackNumber`・`durationMs`・`artistCredits`・`originalAudioSpec` |
| Artist本体 | `ARTIST` | `name`の値 | Artist ID | `name` |
| ReleaseとArtistの関連 | `RELEASE#ARTIST#{artistId}` | `title`の値 | Release ID | `title`・`releaseDate`・`artistCredits` |
| TrackとArtistの関連 | `TRACK#ARTIST#{artistId}` | `title`の値 | Track ID | `releaseId`・`title`・`discNumber`・`trackNumber`・`durationMs`・`artistCredits`・`originalAudioSpec` |


# アクセスパターン別DynamoDB操作

## Artistの一覧
1. ListByNameIdx GSIに対して、PKを`ARTIST`として結果整合のQuery

消費CU

- RCU：下記の仮定だと1程度
  - GSIに投影された「Artist本体」を30件読み取る（1件あたり約250バイト）
- WCU：0

## Artistの検索
1. ListByNameIdx GSIに対して、PKを`ARTIST`・SKを`{検索文字列}`の`begins_with`として結果整合のQuery

消費CU

- RCU：下記の仮定だと0.5程度
  - GSIに投影された「Artist本体」を1件読み取る（1件あたり約250バイト）
- WCU：0

## Artistの取得
1. ベーステーブルに際して、PKを`ARTIST#{artistId}`・SKを`META`として結果整合のGet

消費CU

- RCU：下記の仮定だと0.5程度
  - Artist本体を1件読み取る
- WCU：0

## Releaseの一覧
1. ListByNameIdx GSIに対して、PKを`RELEASE`として結果整合のQuery

消費CU

- RCU：下記の仮定だと2.5程度
  - GSIに投影された「Release本体」を30件読み取る（1件あたり約550バイト）
- WCU：0

## Artist指定によるReleaseの一覧
1. ListByNameIdx GSIに対して、PKを`RELEASE#ARTIST#{artistId}`として結果整合のQuery

消費CU

- RCU：下記の仮定だと3程度
  - GSIに投影された「ReleaseとArtistの関連」を30件読み取る（1件あたり約700バイト）
- WCU：0

## Releaseの検索
1. ListByNameIdx GSIに対して、PKを`RELEASE`・SKを`{検索文字列}`の`begins_with`として結果整合のQuery

消費CU

- RCU：下記の仮定だと0.5程度
  - GSIに投影された「Release本体」を1件読み取る（1件あたり約550バイト）
- WCU：0

## Releaseの取得
1. ベーステーブルに対して、PKを`RELEASE#{releaseId}`として結果整合のQuery

消費CU

- RCU：下記の仮定だと2程度
  - Release本体1件、ReleaseとArtistの関連2件、Release内のTrack15件をまとめて読み取る
- WCU：0

## Trackの取得
1. ベーステーブルに対して、PKを`RELEASE#{releaseId}`・SKを`TRACK#{trackId}`として結果整合のGet
1. ベーステーブルに対して、PKを`TRACK#{trackId}`・SKを`AUDIO#*`として結果整合のQuery

消費CU

- RCU：下記の仮定だと1程度
  - GetでTrack本体を1件、QueryでAudioFileを1件読み取る
- WCU：0

## Trackの一覧
1. ListByNameIdx GSIに対して、PKを`TRACK`として結果整合のQuery

消費CU

- RCU：下記の仮定だと3程度
  - GSIに投影された「Release内のTrack」を30件読み取る（1件あたり約800バイト）
- WCU：0

## Artist指定によるTrackの一覧
1. ListByNameIdx GSIに対して、PKを`TRACK#ARTIST#{artistId}`として結果整合のQuery

消費CU

- RCU：下記の仮定だと3.5程度
  - GSIに投影された「TrackとArtistの関連」を30件読み取る（1件あたり約870バイト）
- WCU：0

## Trackの検索
1. ListByNameIdx GSIに対して、PKを`TRACK`・SKを`{検索文字列}`の`begins_with`として結果整合のQuery

消費CU

- RCU：下記の仮定だと0.5程度
  - GSIに投影された「Release内のTrack」を1件読み取る（1件あたり約800バイト）
- WCU：0

## Release単位の登録
1. 登録するReleaseやその中のTrackにクレジットされているArtist全てに対してArtist本体をPut
1. 書き込みマーカーをPut
1. Release本体をPut
1. ReleaseとArtistの関連をPut
1. Release内のTrackをPut
1. TrackとArtistの関連をPut
1. Track内のAudioFileをPut
1. AudioFileの所属をPut
1. 書き込みマーカーをDelete

1リリースの登録をする際にはTransactionWriteItemsの最大100件の制限は超えることもある程度想定されるため、登録自体は個別で行いつつも途中で失敗した場合結果整合に削除できるように書き込みマーカーで書き込み単位を表す。

途中で失敗した場合には、書き込みマーカーに記載のあるアイテムをDeleteすることで不整合を解消する。
なお、他のReleaseをクレジットしているArtistの削除を防ぐため、書き込みマーカーにはArtist本体は記載しない。

消費CU

- RCU：0
- WCU：下記の仮定だと152程度
  - ベーステーブルはArtist本体2件と書き込みマーカーに記載した78件のPutで80WCU
  - 書き込みマーカーはPutとDeleteでそれぞれ11WCU、合計22WCU
  - ListByNameIdxはArtist本体2件、Release本体1件、ReleaseとArtistの関連2件、Release内のTrack15件、TrackとArtistの関連30件で50WCU

# 詳細スキーマ
## 見積もりにおける仮定
各アイテムとオブジェクトのサイズは、属性名と`List`・`Map`のオーバーヘッドを含む1件あたりの概算とする。

- ReleaseとTrackのタイトルはそれぞれ30バイト、アーティスト名は20バイトとする
- ReleaseとTrackにはそれぞれ2アーティストをクレジットし、先頭のクレジットにのみ3バイトの連結句を設定する
- AudioFileの`objectKey`は100バイト
- `AudioFileSpec`は全属性に値があるものとする
- Releaseには15Trackあり、各Trackには1AudioFileがあるものとする
- 一覧はArtist指定の有無にかかわらず1ページ30件、前方一致検索は1件のヒットを想定する
- 結果整合の読み取りはGet・Queryごとに読み取りサイズを4KiB単位で切り上げ、4KiBあたり0.5RCUとする
- Releaseの登録は新規登録とし、Releaseと全Trackに共通する2アーティストの本体を各1回だけ書き込む
- ベーステーブルとGSIへの書き込みはアイテムごとにサイズを1KiB単位で切り上げ、1KiBあたり1WCUとする

## Release本体
| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `RELEASE#{releaseId}` |
| `SK` | `String` | 必須 | `META` |
| `id` | `String` | 必須 | `releaseId` |
| `title` | `String` | 必須 | リリース名 |
| `releaseDate` | `String` | 任意 | 発売日 |
| `artistCredits` | `List` | 必須 | 表示順に並べたReleaseのクレジット |
| `ListByNameIdxPK` | `String` | 必須 | `RELEASE` |
| `ListByNameIdxSK1` | `String` | 必須 | `title`と同一 |
| `ListByNameIdxSK2` | `String` | 必須 | `id`と同一 |

上記の仮定では620 bytes程度。


## ReleaseとArtistの関連
情報としてはRelease本体と重複しているが、

| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `RELEASE#{releaseId}` |
| `SK` | `String` | 必須 | `ARTIST#{artistId}` |
| `title` | `String` | 必須 | Release本体から複製したリリース名 |
| `releaseDate` | `String` | 任意 | Release本体から複製した発売日 |
| `artistCredits` | `List` | 必須 | Release本体から複製したReleaseのクレジット |
| `ListByNameIdxPK` | `String` | 必須 | `RELEASE#ARTIST#{artistId}` |
| `ListByNameIdxSK1` | `String` | 必須 | `title`の値 |
| `ListByNameIdxSK2` | `String` | 必須 | Release ID |

上記の仮定では700 bytes程度。


## Release内のTrack
| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `RELEASE#{releaseId}` |
| `SK` | `String` | 必須 | `TRACK#{trackId}` |
| `id` | `String` | 必須 | `trackId` |
| `releaseId` | `String` | 必須 | `releaseId` |
| `title` | `String` | 必須 | トラックタイトル |
| `discNumber` | `Number` | 必須 | ディスク番号 |
| `trackNumber` | `Number` | 必須 | トラック番号 |
| `durationMs` | `Number` | 任意 | 再生時間（ミリ秒） |
| `artistCredits` | `List` | 必須 | 表示順に並べたTrackのクレジット |
| `originalAudioFileId` | `String` | 必須 | オリジナル音源データファイルのAudioFile ID |
| `originalAudioSpec` | `Map` | 必須 | オリジナル音源データファイルの`AudioFileSpec` |
| `ListByNameIdxPK` | `String` | 必須 | `TRACK` |
| `ListByNameIdxSK1` | `String` | 必須 | `title`と同一 |
| `ListByNameIdxSK2` | `String` | 必須 | `id`と同一 |

上記の仮定では920 bytes程度。


## TrackとArtistの関連

| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `TRACK#{trackId}` |
| `SK` | `String` | 必須 | `ARTIST#{artistId}` |
| `releaseId` | `String` | 必須 | Release内のTrackから複製したRelease Id |
| `title` | `String` | 必須 | Release内のTrackから複製したトラックタイトル |
| `discNumber` | `Number` | 必須 | ディスク番号 |
| `trackNumber` | `Number` | 必須 | トラック番号 |
| `durationMs` | `Number` | 任意 | Release内のTrackから複製した再生時間（ミリ秒） |
| `artistCredits` | `List` | 必須 | Release内のTrackから複製したTrackのクレジット |
| `originalAudioSpec` | `Map` | 必須 | Release内のTrackから複製したオリジナル音源データファイルの`AudioFileSpec` |
| `ListByNameIdxPK` | `String` | 必須 | `TRACK#ARTIST#{artistId}` |
| `ListByNameIdxSK1` | `String` | 必須 | `title`の値 |
| `ListByNameIdxSK2` | `String` | 必須 | Track ID |

上記の仮定では870 bytes程度。


## Track内のAudioFile
| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `TRACK#{trackId}` |
| `SK` | `String` | 必須 | `AUDIO#{audioFileId}` |
| `id` | `String` | 必須 | `audioFileId` |
| `objectKey` | `String` | 必須 | 音源データストレージ上のキー |
| `spec` | `Map` | 必須 | 音源データファイルの`AudioFileSpec` |

上記の仮定では340 bytes程度。


## AudioFileの所属
| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `AUDIO#{audioFileId}` |
| `SK` | `String` | 必須 | `OWNER` |
| `releaseId` | `String` | 必須 | 所属Release ID |
| `trackId` | `String` | 必須 | 所属Track ID |

上記の仮定では210 bytes程度。


## Artist本体
| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `ARTIST#{artistId}` |
| `SK` | `String` | 必須 | `META` |
| `name` | `String` | 必須 | アーティスト名 |
| `ListByNameIdxPK` | `String` | 必須 | `ARTIST` |
| `ListByNameIdxSK1` | `String` | 必須 | `name`の値 |
| `ListByNameIdxSK2` | `String` | 必須 | Artist ID |

上記の仮定では250 bytes程度。

Artistの表示名を更新するときは、`name`と`ListByNameIdxSK1`を同期する。

## 書き込みマーカー
| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `PK` | `String` | 必須 | `WRITE` |
| `SK` | `String` | 必須 | `writeId` |
| `items` | `List` | 必須 | 今回の書き込みの対象を表す`WriteTarget`のList |

上記の仮定では10,700 bytes程度。


## オブジェクトのスキーマ

### クレジットの要素
`artistCredits`は1件以上の`Map`を含み、リスト内の位置で表示順を表す。

| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `artistId` | `String` | 必須 | クレジットされたArtist ID |
| `name` | `String` | 必須 | クレジット上のアーティスト名 |
| `joinPhrase` | `String` | 任意 | 次のクレジットとの連結句 |

上記の仮定では120 bytes程度。

保存時に値が欠落している任意属性は省略する。
APIが要求する任意値が保存されていない場合は、レスポンスで`null`として表現する。

### AudioFileSpec

| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `format` | `String` | 必須 | 音源フォーマット |
| `sampleRate` | `Number` | 必須 | サンプルレート（Hz） |
| `bitDepth` | `Number` | 任意 | ビット深度（bit） |
| `channels` | `Number` | 必須 | チャンネル数 |
| `bitrate` | `Number` | 任意 | ビットレート（bit/s） |

上記の仮定では65 bytes程度。


### WriteTarget

| 属性 | DynamoDB型 | 必須性 | 内容 |
| --- | --- | --- | --- |
| `pk` | `String` | 必須 | 書き込み対象アイテムのPK |
| `sk` | `String` | 必須 | 書き込み対象アイテムのSK |

上記の仮定では60〜170 bytes程度。
