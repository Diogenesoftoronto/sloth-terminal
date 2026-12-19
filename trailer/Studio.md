# Studio operation guide

The trailer uses Unsloth 2026.12.11. Its local OpenAPI schema published 874 operations across 724 paths. The directory organizes these under 37 upstream tags and one fallback group, **studio**, for untagged routes. A listed operation can require additional hardware, credentials or configuration. All 874 published forms were rendered in tests. Only selected operations ran live.

Press F3 in the workspace to read the local directory or use `sloth atlas` with an optional search term or `--json`. For connected requests, run `sloth endpoint`, choose a server and press F3 from its model list. Use / to search all names and paths, Enter to inspect a form and R to review. F5 opens 36 common shortcuts on this version.

## Contents

- [accounts](#accounts) (8)
- [auth](#auth) (14)
- [browser](#browser) (4)
- [characters](#characters) (26)
- [chat](#chat) (48)
- [computer-use](#computer-use) (9)
- [data-recipe](#data-recipe) (25)
- [datasets](#datasets) (5)
- [editor-preview](#editor-preview) (14)
- [engines](#engines) (6)
- [export](#export) (16)
- [hub](#hub) (45)
- [import](#import) (9)
- [inference](#inference) (175)
- [library](#library) (22)
- [llama](#llama) (5)
- [mcp](#mcp) (36)
- [models](#models) (30)
- [npu](#npu) (10)
- [openai-compat](#openai-compat) (69)
- [picker](#picker) (2)
- [preview](#preview) (8)
- [profile](#profile) (2)
- [prompts](#prompts) (8)
- [providers](#providers) (26)
- [rag](#rag) (33)
- [research-runs](#research-runs) (8)
- [sandbox](#sandbox) (1)
- [scheduled-tasks](#scheduled-tasks) (7)
- [settings](#settings) (144)
- [skills](#skills) (9)
- [studio](#studio) (12)
- [system](#system) (1)
- [systemone](#systemone) (1)
- [training](#training) (30)
- [training-history](#training-history) (4)
- [whisper](#whisper) (1)
- [youtube](#youtube) (1)

## accounts

| Operation | Method and path |
| --- | --- |
| Create Account | `POST /api/accounts` |
| Delete Account | `DELETE /api/accounts/{account_id}` |
| List Accounts | `GET /api/accounts` |
| Regenerate Setup Code | `POST /api/accounts/{account_id}/setup-code` |
| Rename Account | `PUT /api/accounts/{account_id}/username` |
| Set Account Active | `PATCH /api/accounts/{account_id}` |
| Set Account Model Access | `PUT /api/accounts/{account_id}/model-access` |
| Set Owner Login Alias | `PUT /api/accounts/owner/login-alias` |

## auth

| Operation | Method and path |
| --- | --- |
| Allowed Model References | `POST /api/auth/model-access` |
| Auth Status | `GET /api/auth/status` |
| Authenticated Account | `GET /api/auth/account` |
| Change Password | `POST /api/auth/change-password` |
| Create Api Key | `POST /api/auth/api-keys` |
| Desktop Login | `POST /api/auth/desktop-login` |
| Identity | `GET /api/auth/identity` |
| List Api Keys | `GET /api/auth/api-keys` |
| Login | `POST /api/auth/login` |
| Logout | `POST /api/auth/logout` |
| Refresh | `POST /api/auth/refresh` |
| Revoke Api Key | `DELETE /api/auth/api-keys/{key_id}` |
| Set Desktop Initial Password | `POST /api/auth/desktop-initial-password` |
| Update Api Key | `PATCH /api/auth/api-keys/{key_id}` |

## browser

| Operation | Method and path |
| --- | --- |
| Browser Clear Cookies | `POST /api/browser/clear-cookies` |
| Browser Fetch | `POST /api/browser/fetch` |
| Browser Page Cookie | `POST /api/browser/cookie` |
| Browser Page Request | `POST /api/browser/request` |

## characters

| Operation | Method and path |
| --- | --- |
| Add Assistant Template | `POST /api/characters/assistant-templates/{template_id}` |
| Chat Index | `GET /api/characters/chat-index` |
| Create Character | `POST /api/characters` |
| Create Character Chat | `POST /api/characters/chats` |
| Create Persona | `POST /api/characters/personas` |
| Delete Character | `DELETE /api/characters/{character_id}` |
| Delete Character Avatar | `DELETE /api/characters/{character_id}/avatar` |
| Delete Persona | `DELETE /api/characters/personas/{persona_id}` |
| Delete Persona Avatar | `DELETE /api/characters/personas/{persona_id}/avatar` |
| Duplicate Character | `POST /api/characters/{character_id}/duplicate` |
| Export Character | `GET /api/characters/{character_id}/export` |
| Get Character | `GET /api/characters/{character_id}` |
| Get Character Avatar | `GET /api/characters/{character_id}/avatar` |
| Get Chat Scene | `GET /api/characters/chats/{thread_id}` |
| Get Persona Avatar | `GET /api/characters/personas/{persona_id}/avatar` |
| Import Character | `POST /api/characters/import` |
| List Assistant Templates | `GET /api/characters/assistant-templates` |
| List Character Chats | `GET /api/characters/{character_id}/chats` |
| List Characters | `GET /api/characters` |
| List Personas | `GET /api/characters/personas` |
| Put Character Avatar | `PUT /api/characters/{character_id}/avatar` |
| Put Persona Avatar | `PUT /api/characters/personas/{persona_id}/avatar` |
| Replace Character | `POST /api/characters/{character_id}/replace` |
| Update Character | `PATCH /api/characters/{character_id}` |
| Update Chat Scene | `PUT /api/characters/chats/{thread_id}` |
| Update Persona | `PATCH /api/characters/personas/{persona_id}` |

## chat

| Operation | Method and path |
| --- | --- |
| Batch Thread Messages | `POST /api/chat/messages:batch` |
| Chat History Revision | `GET /api/chat/revision` |
| Clear History | `DELETE /api/chat` |
| Clear Project Working Folder | `DELETE /api/chat/projects/{project_id}/working-folder` |
| Compare And Set Settings | `POST /api/chat/settings/compare-and-set` |
| Count Thread Messages | `POST /api/chat/messages:counts` |
| Count Threads | `GET /api/chat/count` |
| Delete Attachment | `DELETE /api/chat/attachments/{message_id}/{attachment_id}` |
| Delete Project | `DELETE /api/chat/projects/{project_id}` |
| Delete Threads | `DELETE /api/chat/threads` |
| Export Chat Pdf | `POST /api/chat-export/pdf` |
| Export History | `GET /api/chat/export` |
| Fork Thread | `POST /api/chat/threads/{thread_id}/fork` |
| Get Agents Md | `GET /api/chat/agents-md` |
| Get Attachment File | `GET /api/chat/attachments/{message_id}/{attachment_id}/file` |
| Get Fork Count | `GET /api/chat/threads/{thread_id}/messages/{message_id}/forks` |
| Get Import Ledger | `GET /api/chat/import-ledger` |
| Get Memory Context | `GET /api/chat/memory-context` |
| Get Pins | `GET /api/chat/pins` |
| Get Project | `GET /api/chat/projects/{project_id}` |
| Get Project Changes | `GET /api/chat/projects/{project_id}/changes` |
| Get Project Folder Access | `GET /api/chat/project-folder-access` |
| Get Settings | `GET /api/chat/settings` |
| Get Sidebar Sections | `GET /api/chat/sidebar-sections` |
| Get Thread | `GET /api/chat/threads/{thread_id}` |
| Get Thread Fork Counts | `GET /api/chat/threads/{thread_id}/forks` |
| Get Thread Message | `GET /api/chat/threads/{thread_id}/messages/{message_id}` |
| Get Thread Messages | `GET /api/chat/threads/{thread_id}/messages` |
| List Attachments | `GET /api/chat/attachments` |
| List Project Files | `GET /api/chat/projects/{project_id}/files` |
| List Projects | `GET /api/chat/projects` |
| List Sidebar Rows | `POST /api/chat/sidebar/rows` |
| List Threads | `GET /api/chat/threads` |
| Migrate Pins | `POST /api/chat/pins/migrate` |
| Patch Project | `PATCH /api/chat/projects/{project_id}` |
| Patch Thread | `PATCH /api/chat/threads/{thread_id}` |
| Put Settings | `PUT /api/chat/settings` |
| Record Import Ledger | `POST /api/chat/import-ledger` |
| Replace Thread Messages | `PUT /api/chat/threads/{thread_id}/messages` |
| Rewind Thread Files | `POST /api/chat/threads/{thread_id}/rewind` |
| Save Project | `POST /api/chat/projects` |
| Save Thread | `POST /api/chat/threads` |
| Save Thread Message | `PUT /api/chat/threads/{thread_id}/messages/{message_id}` |
| Search Project Files | `GET /api/chat/projects/{project_id}/files/search` |
| Set Project Working Folder | `PUT /api/chat/projects/{project_id}/working-folder` |
| Sidebar Thread Rows | `GET /api/chat/sidebar/thread-rows` |
| Sync Sidebar Sections | `POST /api/chat/sidebar-sections` |
| Upload Attachment Original | `POST /api/chat/attachment-originals` |

## computer-use

| Operation | Method and path |
| --- | --- |
| Allow Computer Use App | `POST /api/computer-use/allowed-apps` |
| Block Computer Use App | `POST /api/computer-use/blocked-apps` |
| Computer Use Status | `GET /api/computer-use/status` |
| Remove Computer Use App | `DELETE /api/computer-use/allowed-apps` |
| Request Computer Use Permission | `POST /api/computer-use/permissions/{kind}` |
| Resume Computer Use | `POST /api/computer-use/resume` |
| Revoke Computer Use | `POST /api/computer-use/revoke` |
| Unblock Computer Use App | `DELETE /api/computer-use/blocked-apps` |
| Update Computer Use Settings | `PUT /api/computer-use/settings` |

## data-recipe

| Operation | Method and path |
| --- | --- |
| Cancel Job | `POST /api/data-recipe/jobs/{job_id}/cancel` |
| Create Job | `POST /api/data-recipe/jobs` |
| Create Job Dataset Download Url | `GET /api/data-recipe/jobs/{job_id}/download-url` |
| Current Job | `GET /api/data-recipe/jobs/current` |
| Download Job Dataset | `GET /api/data-recipe/jobs/{job_id}/download` |
| Get Executions | `GET /api/data-recipe/recipes/{recipe_id}/executions` |
| Get Github Env Token Status | `GET /api/data-recipe/seed/github/env-token` |
| Get Recipe | `GET /api/data-recipe/recipes/{recipe_id}` |
| Get Recipes | `GET /api/data-recipe/recipes` |
| Import Legacy Recipes | `POST /api/data-recipe/recipes/import` |
| Inspect Seed Dataset | `POST /api/data-recipe/seed/inspect` |
| Inspect Seed Upload | `POST /api/data-recipe/seed/inspect-upload` |
| Job Analysis | `GET /api/data-recipe/jobs/{job_id}/analysis` |
| Job Dataset | `GET /api/data-recipe/jobs/{job_id}/dataset` |
| Job Events | `POST /api/data-recipe/jobs/{job_id}/events` |
| Job Status | `GET /api/data-recipe/jobs/{job_id}/status` |
| List Mcp Tools | `POST /api/data-recipe/mcp/tools` |
| Publish Job Dataset | `POST /api/data-recipe/jobs/{job_id}/publish` |
| Put Execution | `PUT /api/data-recipe/recipes/{recipe_id}/executions/{execution_id}` |
| Put Recipe | `PUT /api/data-recipe/recipes/{recipe_id}` |
| Remove Recipe | `DELETE /api/data-recipe/recipes/{recipe_id}` |
| Remove Unstructured Block | `DELETE /api/data-recipe/seed/unstructured-block/{block_id}` |
| Remove Unstructured File | `DELETE /api/data-recipe/seed/unstructured-file/{block_id}/{file_id}` |
| Upload Unstructured File | `POST /api/data-recipe/seed/upload-unstructured-file` |
| Validate | `POST /api/data-recipe/validate` |

## datasets

| Operation | Method and path |
| --- | --- |
| Ai Assist Mapping | `POST /api/datasets/ai-assist-mapping` |
| Check Format | `POST /api/datasets/check-format` |
| Get Dataset Download Progress | `GET /api/datasets/download-progress` |
| List Local Datasets | `GET /api/datasets/local` |
| Upload Dataset | `POST /api/datasets/upload` |

## editor-preview

| Operation | Method and path |
| --- | --- |
| Blender Exchange | `POST /api/editor-preview/adapter/blender/{session_id}/exchange` |
| Close | `DELETE /api/editor-preview/sessions/{session_id}` |
| Create | `POST /api/editor-preview/sessions/{editor}` |
| Create Hosted | `POST /api/editor-preview/host/sessions/{editor}` |
| Download | `GET /api/editor-preview/adapters/{editor}` |
| Exchange | `POST /api/editor-preview/adapter/roblox/{session_id}/exchange` |
| Get Input | `GET /api/editor-preview/adapter/{editor}/{session_id}/input` |
| Hosted Frame | `GET /api/editor-preview/host/sessions/{session_id}/frame` |
| Hosted Input | `POST /api/editor-preview/host/sessions/{session_id}/input` |
| Hosted Ticket | `POST /api/editor-preview/host/sessions/{session_id}/ticket` |
| List Hosted | `GET /api/editor-preview/host/sessions` |
| Send Input | `POST /api/editor-preview/sessions/{session_id}/input` |
| Stream Frames | `GET /api/editor-preview/sessions/{session_id}/frames` |
| Upload Frame | `POST /api/editor-preview/adapter/{editor}/{session_id}/frame` |

## engines

| Operation | Method and path |
| --- | --- |
| Cancel | `POST /api/engines/{engine}/cancel` |
| Install | `POST /api/engines/{engine}/install` |
| List Engines | `GET /api/engines` |
| Remove | `DELETE /api/engines/{engine}` |
| Remove Wsl Environment | `DELETE /api/engines/wsl/environment` |
| Rollback | `POST /api/engines/{engine}/rollback` |

## export

| Operation | Method and path |
| --- | --- |
| Cancel Export | `POST /api/export/cancel` |
| Cleanup Export Memory | `POST /api/export/cleanup` |
| Convert Q4Nx | `POST /api/export/convert/q4nx` |
| Export Base Model | `POST /api/export/export/base` |
| Export Diffusion Lora | `POST /api/export/export/diffusion-lora` |
| Export Gguf | `POST /api/export/export/gguf` |
| Export Lora Adapter | `POST /api/export/export/lora` |
| Export Merged Model | `POST /api/export/export/merged` |
| Get Decision Export Info | `GET /api/export/decision-info` |
| Get Export Logs | `GET /api/export/logs` |
| Get Export Status | `GET /api/export/status` |
| Get Moe Info | `GET /api/export/moe-info` |
| Load Checkpoint | `POST /api/export/load-checkpoint` |
| Probe Llm Compressor Export | `GET /api/export/llm-compressor-probe` |
| Run Export | `POST /api/export/run` |
| Stream Export Logs | `POST /api/export/logs/stream` |

## hub

| Operation | Method and path |
| --- | --- |
| Add Scan Folder Endpoint | `POST /api/hub/scan-folders` |
| Ai Assist Mapping | `POST /api/hub/datasets/ai-assist-mapping` |
| Cancel Dataset Download | `POST /api/hub/datasets/download/cancel` |
| Cancel Download Model | `POST /api/hub/download/cancel` |
| Check Format | `POST /api/hub/datasets/check-format` |
| Delete Cached Dataset | `DELETE /api/hub/datasets/cached` |
| Delete Cached Model | `DELETE /api/hub/delete-cached` |
| Delete Engram Table | `DELETE /api/hub/engram-table` |
| Delete Impact | `POST /api/hub/delete-impact` |
| Delete Local Model | `DELETE /api/hub/local/delete` |
| Delete Uploaded Dataset | `DELETE /api/hub/datasets/local/upload` |
| Download Dataset | `POST /api/hub/datasets/download` |
| Download Model | `POST /api/hub/download` |
| Get Active Dataset Downloads | `GET /api/hub/datasets/active-downloads` |
| Get Active Downloads | `GET /api/hub/active-downloads` |
| Get Checkpoint Update | `GET /api/hub/checkpoint-update` |
| Get Dataset Download Progress | `GET /api/hub/datasets/download-progress` |
| Get Dataset Download Status | `GET /api/hub/datasets/download-status` |
| Get Dataset Transport Status | `GET /api/hub/datasets/transport-status` |
| Get Download Progress | `GET /api/hub/download-progress` |
| Get Download Status | `GET /api/hub/download-status` |
| Get Gguf Download Progress | `GET /api/hub/gguf-download-progress` |
| Get Gguf Variants | `GET /api/hub/gguf-variants` |
| Get Hub Dataset Options | `POST /api/hub/datasets/hub-options` |
| Get Local Dataset Options | `POST /api/hub/datasets/local-options` |
| Get Model Transport Status | `GET /api/hub/transport-status` |
| Get Models Folder | `GET /api/hub/models-folder` |
| Get Scan Folders | `GET /api/hub/scan-folders` |
| Is Sdxl Checkpoint | `GET /api/hub/sdxl-checkpoint` |
| List Cached Datasets | `GET /api/hub/datasets/cached` |
| List Cached Gguf | `GET /api/hub/cached-gguf` |
| List Cached Models | `GET /api/hub/cached-models` |
| List Hidden Models | `GET /api/hub/hidden-models` |
| List Local Datasets | `GET /api/hub/datasets/local` |
| List Local Models | `GET /api/hub/local` |
| List Unsloth Models | `GET /api/hub/unsloth-models` |
| Orphan Companions | `GET /api/hub/orphan-companions` |
| Relay | `HEAD /api/hub/proxy/{path}` |
| Relay | `GET /api/hub/proxy/{path}` |
| Relay | `HEAD /api/hub/datasets-server-proxy/{path}` |
| Relay | `GET /api/hub/datasets-server-proxy/{path}` |
| Remove Scan Folder Endpoint | `DELETE /api/hub/scan-folders/{folder_id}` |
| Reveal Local Model | `POST /api/hub/local/reveal` |
| Upload Dataset | `POST /api/hub/datasets/upload` |
| Validate Token | `POST /api/hub/token/validate` |

## import

| Operation | Method and path |
| --- | --- |
| External Import | `POST /api/import/{source}` |
| External Import Projects | `GET /api/import/{source}/projects` |
| External Import Setup | `GET /api/import/{source}/setup` |
| External Import Status | `GET /api/import/{source}/status` |
| Import Overview | `GET /api/import/overview` |
| Unsloth Import | `POST /api/import/unsloth` |
| Unsloth Import Candidates | `GET /api/import/unsloth/candidates` |
| Update Import Selection | `PUT /api/import/{source}/selection` |
| Update Import Settings | `PUT /api/import/settings` |

## inference

| Operation | Method and path |
| --- | --- |
| Active Chat Generation Runs | `GET /api/inference/chat-runs/active` |
| Add Gallery Audio To Project | `POST /api/inference/audio/gallery/{audio_id}/project` |
| Add Gallery Image To Project | `POST /api/inference/images/gallery/{image_id}/project` |
| Add Gallery Video To Project | `POST /api/inference/video/gallery/{video_id}/project` |
| Analyze Audio | `POST /api/inference/audio/analyze` |
| Ane Prefill Availability | `POST /api/inference/ane-prefill-availability` |
| Anthropic Count Tokens | `POST /api/inference/messages/count_tokens` |
| Anthropic Messages | `POST /api/inference/messages` |
| Archive Gallery Transcript | `PATCH /api/inference/audio/transcripts/{transcript_id}` |
| Audio Catalog | `GET /api/inference/audio/catalog` |
| Audio Download Plan | `POST /api/inference/audio/download-plan` |
| Browser Action Result | `POST /api/inference/browser-action-result` |
| Cancel Audio Run | `POST /api/inference/audio/cancel` |
| Cancel Chat Generation Run | `POST /api/inference/chat-runs/{run_id}/cancel` |
| Cancel Diffusion Generation | `POST /api/inference/images/generate/cancel` |
| Cancel Diffusion Queue Job | `POST /api/inference/images/queue/{job_id}/cancel` |
| Cancel Inference | `POST /api/inference/cancel` |
| Cancel Restyle | `POST /api/inference/video/restyle/cancel` |
| Cancel Restyle Setup | `POST /api/inference/video/restyle/setup/cancel` |
| Cancel Resumable Chat Completions | `DELETE /api/inference/chat/completions/resume/{stream_id}` |
| Cancel Status | `GET /api/inference/cancel/{cancel_id}` |
| Cancel Video Generation | `POST /api/inference/video/generate/cancel` |
| Chat Count Tokens | `POST /api/inference/chat/count_tokens` |
| Chat Generation Events | `POST /api/inference/chat-runs/{run_id}/events` |
| Check Transformers Upgrade Route | `POST /api/inference/transformers-upgrade-check` |
| Clear Api Monitor | `DELETE /api/inference/monitor` |
| Clear Diffusion Queue | `DELETE /api/inference/images/queue` |
| Clear Gallery Audio | `DELETE /api/inference/audio/gallery` |
| Clear Gallery Images | `DELETE /api/inference/images/gallery` |
| Clear Gallery Transcripts | `DELETE /api/inference/audio/transcripts` |
| Clear Gallery Videos | `DELETE /api/inference/video/gallery` |
| Confirm Tool Call | `POST /api/inference/tool-confirm` |
| Cosmos Guardrail Install Start | `POST /api/inference/video/cosmos-guardrail/install` |
| Cosmos Guardrail Status | `GET /api/inference/video/cosmos-guardrail` |
| Create Audio Voice | `POST /api/inference/audio/voices` |
| Create Chat Generation Run | `POST /api/inference/chat-runs` |
| Create Openai Container | `POST /api/inference/external/openai/containers/create` |
| Create Sandbox Download Link | `POST /api/inference/sandbox-download-link` |
| Delete Api Monitor Entry | `DELETE /api/inference/monitor/{entry_id}` |
| Delete Audio Input | `DELETE /api/inference/audio/inputs/{input_id}` |
| Delete Audio Voice | `DELETE /api/inference/audio/voices/{voice_id}` |
| Delete Gallery Audio | `DELETE /api/inference/audio/gallery/{audio_id}` |
| Delete Gallery Audio Group | `DELETE /api/inference/audio/gallery/group/{group_id}` |
| Delete Gallery Image | `DELETE /api/inference/images/gallery/{image_id}` |
| Delete Gallery Transcript | `DELETE /api/inference/audio/transcripts/{transcript_id}` |
| Delete Gallery Video | `DELETE /api/inference/video/gallery/{video_id}` |
| Delete Openai Container | `POST /api/inference/external/openai/containers/delete` |
| Diffusion Download Plan | `POST /api/inference/images/download-plan` |
| Diffusion Generate Progress | `GET /api/inference/images/generate-progress` |
| Diffusion Inference Info | `GET /api/inference/images/info` |
| Diffusion Load Progress | `GET /api/inference/images/load-progress` |
| Diffusion Status | `GET /api/inference/images/status` |
| Enqueue Diffusion Image | `POST /api/inference/images/queue` |
| Estimate Memory | `POST /api/inference/estimate-memory` |
| Export Gallery Video | `GET /api/inference/video/gallery/{video_id}/export` |
| Extract Gallery Video Audio | `POST /api/inference/video/gallery/{video_id}/audio-input` |
| Fast Verify Availability | `POST /api/inference/fast-verify-availability` |
| Generate Audio | `POST /api/inference/audio/generate` |
| Generate Diffusion Image | `POST /api/inference/images/generate` |
| Generate Stream | `POST /api/inference/generate/stream` |
| Generate Video | `POST /api/inference/video/generate` |
| Get Active Generations | `GET /api/inference/active-generations` |
| Get Api Monitor | `GET /api/inference/monitor` |
| Get Api Monitor Entry | `GET /api/inference/monitor/{entry_id}` |
| Get Audio Input File | `GET /api/inference/audio/inputs/{input_id}/file` |
| Get Audio Voice File | `GET /api/inference/audio/voices/{voice_id}/file` |
| Get Chat Generation Run | `GET /api/inference/chat-runs/{run_id}` |
| Get Gallery Audio File | `GET /api/inference/audio/gallery/{audio_id}/file` |
| Get Gallery Audio File Signed | `GET /api/inference/audio/gallery/{audio_id}/file-signed` |
| Get Gallery Audio Signed Url | `GET /api/inference/audio/gallery/{audio_id}/signed-url` |
| Get Gallery Audio Source File | `GET /api/inference/audio/gallery/{audio_id}/source/file` |
| Get Gallery Image File | `GET /api/inference/images/gallery/{image_id}/file` |
| Get Gallery Image File Signed | `GET /api/inference/images/gallery/{image_id}/file-signed` |
| Get Gallery Image Signed Url | `GET /api/inference/images/gallery/{image_id}/signed-url` |
| Get Gallery Transcript | `GET /api/inference/audio/transcripts/{transcript_id}` |
| Get Gallery Video File | `GET /api/inference/video/gallery/{video_id}/file` |
| Get Gallery Video File Signed | `GET /api/inference/video/gallery/{video_id}/file-signed` |
| Get Gallery Video Frame | `GET /api/inference/video/gallery/{video_id}/frame` |
| Get Gallery Video Signed Url | `GET /api/inference/video/gallery/{video_id}/signed-url` |
| Get Llama Flags | `GET /api/inference/llama-flags` |
| Get Load Progress | `GET /api/inference/load-progress` |
| Get Sampling Defaults | `GET /api/inference/sampling-defaults` |
| Get Search Image Thumbnail | `GET /api/inference/search-images/{image_id}` |
| Get Tool Task By Label | `GET /api/inference/tool-tasks/by-label` |
| Images Batching Race | `POST /api/inference/images/batching/race` |
| Inference Status | `GET /api/inference/status` |
| Install Latest Transformers Route | `POST /api/inference/install-latest-transformers` |
| Int8 Prefill Availability | `POST /api/inference/int8-prefill-availability` |
| List Audio Voices | `GET /api/inference/audio/voices` |
| List Diffusion Queue | `GET /api/inference/images/queue` |
| List Gallery Audio | `GET /api/inference/audio/gallery` |
| List Gallery Images | `GET /api/inference/images/gallery` |
| List Gallery Transcripts | `GET /api/inference/audio/transcripts` |
| List Gallery Videos | `GET /api/inference/video/gallery` |
| List Openai Containers | `POST /api/inference/external/openai/containers/list` |
| List Sandbox Files | `GET /api/inference/sandbox/{session_id}` |
| Load Diffusion Model | `POST /api/inference/images/load` |
| Load Model | `POST /api/inference/load` |
| Load Video Model | `POST /api/inference/video/load` |
| Loaded Inference Models | `GET /api/inference/loaded-models` |
| Lookup Search Images | `POST /api/inference/search-images/lookup` |
| Mask Segment | `POST /api/inference/images/segment` |
| Mask Segmenter Cancel | `POST /api/inference/images/segment/cancel` |
| Mask Segmenter Download | `POST /api/inference/images/segment/download` |
| Mask Segmenter Release | `POST /api/inference/images/segment/release` |
| Mask Segmenter Status | `GET /api/inference/images/segment/status` |
| Media Catalog | `GET /api/inference/media/catalog` |
| Mlx Drafters | `POST /api/inference/mlx-drafters` |
| Move Diffusion Queue Job | `POST /api/inference/images/queue/{job_id}/move` |
| Move Gallery Audio | `POST /api/inference/audio/gallery/{audio_id}/move` |
| Move Gallery Image | `POST /api/inference/images/gallery/{image_id}/move` |
| Move Gallery Video | `POST /api/inference/video/gallery/{video_id}/move` |
| Open Sandbox File | `POST /api/inference/sandbox/{session_id}/open` |
| Openai Audio Speech | `POST /api/inference/audio/speech` |
| Openai Audio Transcriptions | `POST /api/inference/audio/transcriptions` |
| Openai Audio Translations | `POST /api/inference/audio/translations` |
| Openai Chat Completions | `POST /api/inference/chat/completions` |
| Openai Completions | `POST /api/inference/completions` |
| Openai Create Video | `POST /api/inference/videos` |
| Openai Delete Video | `DELETE /api/inference/videos/{video_id}` |
| Openai Download Video Content | `GET /api/inference/videos/{video_id}/content` |
| Openai Embeddings | `POST /api/inference/embeddings` |
| Openai Image Generations | `POST /api/inference/images/generations` |
| Openai List Models | `GET /api/inference/models` |
| Openai List Videos | `GET /api/inference/videos` |
| Openai Responses | `POST /api/inference/responses` |
| Openai Retrieve Model | `GET /api/inference/models/{model_id}` |
| Openai Retrieve Video | `GET /api/inference/videos/{video_id}` |
| Preview Restyle | `POST /api/inference/video/restyle/preview` |
| Prompt Upsampler Cancel | `POST /api/inference/images/prompt-upsampler/cancel` |
| Prompt Upsampler Download | `POST /api/inference/images/prompt-upsampler/download` |
| Prompt Upsampler Preview | `POST /api/inference/images/prompt-upsampler/preview` |
| Prompt Upsampler Release | `POST /api/inference/images/prompt-upsampler/release` |
| Prompt Upsampler Status | `GET /api/inference/images/prompt-upsampler/status` |
| Prompt Upsampler Warm | `POST /api/inference/images/prompt-upsampler/warm` |
| Restyle Media | `GET /api/inference/video/restyle/{job_id}/{kind}.mp4` |
| Restyle Progress | `GET /api/inference/video/restyle/progress` |
| Restyle Status | `GET /api/inference/video/restyle/status` |
| Resume Chat Completions | `POST /api/inference/chat/completions/resume/{stream_id}` |
| Reveal Sandbox Dir | `POST /api/inference/sandbox/{session_id}/reveal` |
| Run Audio Workflow | `POST /api/inference/audio/run` |
| Serve Sandbox File | `HEAD /api/inference/sandbox/{session_id}/{filename}` |
| Serve Sandbox File | `GET /api/inference/sandbox/{session_id}/{filename}` |
| Setup Restyle | `POST /api/inference/video/restyle/setup` |
| Start Restyle | `POST /api/inference/video/restyle` |
| Stop Tool Task | `POST /api/inference/tool-tasks/{task_id}/stop` |
| Stt Download | `POST /api/inference/audio/stt/download` |
| Stt Download Cancel | `POST /api/inference/audio/stt/download/cancel` |
| Stt Load | `POST /api/inference/audio/stt/load` |
| Stt Model Capabilities | `GET /api/inference/audio/stt/capabilities` |
| Stt Status | `GET /api/inference/audio/stt/status` |
| Stt Unload | `POST /api/inference/audio/stt/unload` |
| Stt Validate | `POST /api/inference/audio/stt/validate` |
| Tool Approval Status | `POST /api/inference/tool-approval-status` |
| Transcribe Audio | `POST /api/inference/audio/transcribe` |
| Transcribe Audio Input | `POST /api/inference/audio/inputs/{input_id}/transcribe` |
| Transcribe Audio Raw | `POST /api/inference/audio/transcribe/raw` |
| Transcribe Audio Source | `POST /api/inference/audio/transcribe/source` |
| Unload Diffusion Model | `POST /api/inference/images/unload` |
| Unload Model | `POST /api/inference/unload` |
| Unload Restyle | `POST /api/inference/video/restyle/unload` |
| Unload Video Model | `POST /api/inference/video/unload` |
| Update Audio Voice | `PATCH /api/inference/audio/voices/{voice_id}` |
| Update Gallery Audio Flags | `PATCH /api/inference/audio/gallery/{audio_id}` |
| Update Gallery Image Flags | `PATCH /api/inference/images/gallery/{image_id}` |
| Update Gallery Video Flags | `PATCH /api/inference/video/gallery/{video_id}` |
| Upload Audio Input | `POST /api/inference/audio/inputs` |
| Upload Sandbox File | `POST /api/inference/sandbox/{session_id}/upload` |
| Validate Model | `POST /api/inference/validate` |
| Video Download Plan | `POST /api/inference/video/download-plan` |
| Video Fused Guidance Race | `POST /api/inference/video/fused-guidance/race` |
| Video Generate Progress | `GET /api/inference/video/generate-progress` |
| Video Load Progress | `GET /api/inference/video/load-progress` |
| Video Queue Jobs | `GET /api/inference/video/queue` |
| Video Status | `GET /api/inference/video/status` |

## library

| Operation | Method and path |
| --- | --- |
| Add Item To Project | `POST /api/library/items/project` |
| Create Folder | `POST /api/library/folders` |
| Delete Folder | `DELETE /api/library/folders/{folder_id}` |
| Delete Item | `POST /api/library/items/delete` |
| Download Item | `HEAD /api/library/items/download` |
| Download Item | `GET /api/library/items/download` |
| Get Favorites | `GET /api/library/favorites` |
| Get Item Stream Url | `GET /api/library/items/stream-url` |
| Get Item Thumbnail | `GET /api/library/items/thumbnail` |
| Get Library | `GET /api/library` |
| Get Locations | `GET /api/library/locations` |
| Get Upload File | `GET /api/library/uploads/{upload_id}/file` |
| Mark Item Opened | `POST /api/library/items/opened` |
| Move Location | `POST /api/library/locations/move` |
| Patch Folder | `PATCH /api/library/folders/{folder_id}` |
| Patch Item | `PATCH /api/library/items` |
| Put Upload Text | `PUT /api/library/uploads/{upload_id}/text` |
| Reveal Item | `POST /api/library/items/reveal` |
| Reveal Location | `POST /api/library/locations/reveal` |
| Stream Item | `HEAD /api/library/items/stream` |
| Stream Item | `GET /api/library/items/stream` |
| Upload Files | `POST /api/library/uploads` |

## llama

| Operation | Method and path |
| --- | --- |
| Llama Backend Status | `GET /api/llama/backend` |
| Llama Backend Switch | `POST /api/llama/backend` |
| Llama Update | `POST /api/llama/update` |
| Llama Update Changelog | `GET /api/llama/update-changelog` |
| Llama Update Status | `GET /api/llama/update-status` |

## mcp

| Operation | Method and path |
| --- | --- |
| Answer Google Approval | `POST /api/mcp/servers/connectors/google-approval/{approval_id}` |
| Call Mcp Ui Tool | `POST /api/mcp/servers/{server_id}/ui-tool-call` |
| Cancel Oauth Flow | `DELETE /api/mcp/servers/oauth/flows/{flow_id}` |
| Complete Pending Oauth Signin | `POST /api/mcp/servers/oauth/complete` |
| Create Mcp Server | `POST /api/mcp/servers/` |
| Decode Stdio Command | `POST /api/mcp/servers/stdio/decode` |
| Delete Mcp Server | `DELETE /api/mcp/servers/{server_id}` |
| Encode Stdio Command | `POST /api/mcp/servers/stdio/encode` |
| Get Google Approval | `GET /api/mcp/servers/connectors/google-approval/{approval_id}` |
| Get Oauth Flow | `GET /api/mcp/servers/oauth/flows/{flow_id}` |
| Get Signin Probe | `GET /api/mcp/servers/probes/{probe_id}` |
| Import Local Mcp Servers | `POST /api/mcp/servers/import/local` |
| Import Mcp Servers | `POST /api/mcp/servers/import` |
| Install Unreal Tools | `POST /api/mcp/servers/builtins/unreal/install-tools` |
| List Auth State | `GET /api/mcp/servers/auth-state` |
| List Builtins | `GET /api/mcp/servers/builtins` |
| List Connectors | `GET /api/mcp/servers/connectors` |
| List Local Mcp Servers | `GET /api/mcp/servers/import/local` |
| List Mcp Server Tools | `GET /api/mcp/servers/{server_id}/tools` |
| List Mcp Servers | `GET /api/mcp/servers/` |
| List Pending Oauth Signins | `GET /api/mcp/servers/oauth/pending` |
| List Research Search Tools | `GET /api/mcp/servers/research-tools` |
| Read Mcp Ui Resource | `GET /api/mcp/servers/{server_id}/ui-resource` |
| Refresh Mcp Server Tools | `POST /api/mcp/servers/{server_id}/refresh` |
| Replace Google Client | `PUT /api/mcp/servers/connectors/google-client` |
| Replace Local Token | `PUT /api/mcp/servers/import/local` |
| Scan Local Servers | `GET /api/mcp/servers/import/local/scan` |
| Setup Blender | `PUT /api/mcp/servers/builtins/blender` |
| Setup Editor | `PUT /api/mcp/servers/builtins/{editor}` |
| Sign Out Mcp Server | `POST /api/mcp/servers/{server_id}/oauth/sign-out` |
| Start Oauth Sign In | `POST /api/mcp/servers/{server_id}/oauth/start` |
| Submit Dropbox Code | `POST /api/mcp/servers/oauth/flows/{flow_id}/dropbox-code` |
| Test Blender | `POST /api/mcp/servers/builtins/blender/test` |
| Test Editor | `POST /api/mcp/servers/builtins/{editor}/test` |
| Test Mcp Server | `POST /api/mcp/servers/test` |
| Update Mcp Server | `PUT /api/mcp/servers/{server_id}` |

## models

| Operation | Method and path |
| --- | --- |
| Add Scan Folder Endpoint | `POST /api/models/scan-folders` |
| Browse Folders | `GET /api/models/browse-folders` |
| Check Embedding Model | `GET /api/models/check-embedding/{model_name}` |
| Check Vision Model | `GET /api/models/check-vision/{model_name}` |
| Create Browse Folder | `POST /api/models/browse-folders` |
| Delete Cached Model | `DELETE /api/models/delete-cached` |
| Delete Finetuned Model | `DELETE /api/models/delete-finetuned` |
| Discard Remote Code Download | `POST /api/models/discard-remote-code` |
| Get Cached Model Path | `GET /api/models/cached-model-path` |
| Get Download Progress | `GET /api/models/download-progress` |
| Get Export Size | `GET /api/models/export-size` |
| Get Gguf Download Progress | `GET /api/models/gguf-download-progress` |
| Get Gguf Variants | `GET /api/models/gguf-variants` |
| Get Kv Cache Estimate | `GET /api/models/kv-cache-estimate` |
| Get Lora Base Model | `GET /api/models/loras/{lora_path}/base-model` |
| Get Model Config | `GET /api/models/config/{model_name}` |
| Get Recommended Folders | `GET /api/models/recommended-folders` |
| Get Scan Folders | `GET /api/models/scan-folders` |
| List Cached Gguf | `GET /api/models/cached-gguf` |
| List Cached Models | `GET /api/models/cached-models` |
| List Checkpoints | `GET /api/models/checkpoints` |
| List Local Models | `GET /api/models/local` |
| List Models | `GET /api/models/list` |
| Remove Scan Folder Endpoint | `DELETE /api/models/scan-folders/{folder_id}` |
| Reveal Cached Model | `POST /api/models/reveal-cached-model` |
| Scan Diffusion Controlnets | `GET /api/models/diffusion-controlnets` |
| Scan Diffusion Embeddings | `GET /api/models/diffusion-embeddings` |
| Scan Diffusion Loras | `GET /api/models/diffusion-loras` |
| Scan Loras | `GET /api/models/loras` |
| Scan Model Remote Code | `POST /api/models/remote-code-scan` |

## npu

| Operation | Method and path |
| --- | --- |
| Cancel Npu Download | `POST /api/npu/models/{model_id}/download/cancel` |
| Delete Npu Checkpoint | `DELETE /api/npu/checkpoints/{checkpoint}` |
| Delete Npu Model | `DELETE /api/npu/models/{model_id}` |
| Download Npu Model | `POST /api/npu/models/{model_id}/download` |
| Enable Npu | `POST /api/npu/enable` |
| Follow Npu Download | `GET /api/npu/models/{model_id}/download` |
| List Npu Downloads | `GET /api/npu/downloads` |
| List Npu Models | `GET /api/npu/models` |
| Npu Compat | `GET /api/npu/compat` |
| Npu Status | `GET /api/npu/status` |

## openai-compat

| Operation | Method and path |
| --- | --- |
| Analyze Audio | `POST /v1/audio/analyze` |
| Ane Prefill Availability | `POST /v1/ane-prefill-availability` |
| Anthropic Count Tokens | `POST /v1/messages/count_tokens` |
| Anthropic Messages | `POST /v1/messages` |
| Cancel Audio Run | `POST /v1/audio/cancel` |
| Cancel Fine Tuning Job | `POST /v1/fine_tuning/jobs/{job_id}/cancel` |
| Cancel Resumable Chat Completions | `DELETE /v1/chat/completions/resume/{stream_id}` |
| Chat Count Tokens | `POST /v1/chat/count_tokens` |
| Create Audio Voice | `POST /v1/audio/voices` |
| Create File | `POST /v1/files` |
| Create Fine Tuning Job | `POST /v1/fine_tuning/jobs` |
| Create Openai Container | `POST /v1/external/openai/containers/create` |
| Create Sandbox Download Link | `POST /v1/sandbox-download-link` |
| Delete Audio Input | `DELETE /v1/audio/inputs/{input_id}` |
| Delete Audio Voice | `DELETE /v1/audio/voices/{voice_id}` |
| Delete Openai Container | `POST /v1/external/openai/containers/delete` |
| Estimate Memory | `POST /v1/estimate-memory` |
| Fast Verify Availability | `POST /v1/fast-verify-availability` |
| Generate Audio | `POST /v1/audio/generate` |
| Generate Stream | `POST /v1/generate/stream` |
| Get Audio Input File | `GET /v1/audio/inputs/{input_id}/file` |
| Get Audio Voice File | `GET /v1/audio/voices/{voice_id}/file` |
| Get Gallery Audio File | `GET /v1/audio/gallery/{audio_id}/file` |
| Get Gallery Audio File Signed | `GET /v1/audio/gallery/{audio_id}/file-signed` |
| Get Gallery Audio Signed Url | `GET /v1/audio/gallery/{audio_id}/signed-url` |
| Get Llama Flags | `GET /v1/llama-flags` |
| Get Load Progress | `GET /v1/load-progress` |
| Inference Status | `GET /v1/status` |
| Int8 Prefill Availability | `POST /v1/int8-prefill-availability` |
| List Audio Voices | `GET /v1/audio/voices` |
| List Files | `GET /v1/files` |
| List Fine Tuning Checkpoints | `GET /v1/fine_tuning/jobs/{job_id}/checkpoints` |
| List Fine Tuning Events | `GET /v1/fine_tuning/jobs/{job_id}/events` |
| List Fine Tuning Jobs | `GET /v1/fine_tuning/jobs` |
| List Openai Containers | `POST /v1/external/openai/containers/list` |
| List Sandbox Files | `GET /v1/sandbox/{session_id}` |
| Load Model | `POST /v1/load` |
| Mlx Drafters | `POST /v1/mlx-drafters` |
| Open Sandbox File | `POST /v1/sandbox/{session_id}/open` |
| Openai Audio Speech | `POST /v1/audio/speech` |
| Openai Audio Transcriptions | `POST /v1/audio/transcriptions` |
| Openai Audio Translations | `POST /v1/audio/translations` |
| Openai Chat Completions | `POST /v1/chat/completions` |
| Openai Completions | `POST /v1/completions` |
| Openai Create Video | `POST /v1/videos` |
| Openai Delete Video | `DELETE /v1/videos/{video_id}` |
| Openai Download Video Content | `GET /v1/videos/{video_id}/content` |
| Openai Embeddings | `POST /v1/embeddings` |
| Openai Image Generations | `POST /v1/images/generations` |
| Openai List Models | `GET /v1/models` |
| Openai List Videos | `GET /v1/videos` |
| Openai Responses | `POST /v1/responses` |
| Openai Retrieve Model | `GET /v1/models/{model_id}` |
| Openai Retrieve Video | `GET /v1/videos/{video_id}` |
| Pause Or Resume Fine Tuning Job | `POST /v1/fine_tuning/jobs/{job_id}/resume` |
| Pause Or Resume Fine Tuning Job | `POST /v1/fine_tuning/jobs/{job_id}/pause` |
| Read Instance Capabilities | `GET /v1/unsloth/capabilities` |
| Resume Chat Completions | `POST /v1/chat/completions/resume/{stream_id}` |
| Retrieve File | `GET /v1/files/{file_id}` |
| Retrieve Fine Tuning Job | `GET /v1/fine_tuning/jobs/{job_id}` |
| Reveal Sandbox Dir | `POST /v1/sandbox/{session_id}/reveal` |
| Run Audio Workflow | `POST /v1/audio/run` |
| Serve Sandbox File | `HEAD /v1/sandbox/{session_id}/{filename}` |
| Serve Sandbox File | `GET /v1/sandbox/{session_id}/{filename}` |
| Unload Model | `POST /v1/unload` |
| Update Audio Voice | `PATCH /v1/audio/voices/{voice_id}` |
| Upload Audio Input | `POST /v1/audio/inputs` |
| Upload Sandbox File | `POST /v1/sandbox/{session_id}/upload` |
| Validate Model | `POST /v1/validate` |

## picker

| Operation | Method and path |
| --- | --- |
| Get Default Chat Template Route | `GET /api/picker/chat-template/{model_name}` |
| Validate Chat Template Route | `POST /api/picker/validate-chat-template` |

## preview

| Operation | Method and path |
| --- | --- |
| List Previews | `GET /p` |
| Preview Asset | `GET /p/_assets/{asset_path}` |
| Preview Chat Checkpoint | `POST /p/{run}/{checkpoint}/v1/chat/completions` |
| Preview Chat Latest | `POST /p/{run}/v1/chat/completions` |
| Preview Models Checkpoint | `GET /p/{run}/{checkpoint}/v1/models` |
| Preview Models Latest | `GET /p/{run}/v1/models` |
| Preview Page Checkpoint | `GET /p/{run}/{checkpoint}` |
| Preview Page Latest | `GET /p/{run}` |

## profile

| Operation | Method and path |
| --- | --- |
| Export Profile Usage | `GET /api/profile/stats/export` |
| Get Profile Stats | `GET /api/profile/stats` |

## prompts

| Operation | Method and path |
| --- | --- |
| Bulk Entries | `POST /api/prompts/entries/bulk` |
| Bulk Lists | `POST /api/prompts/lists/bulk` |
| Get Entries | `GET /api/prompts/entries` |
| Get Lists | `GET /api/prompts/lists` |
| Put Entry | `PUT /api/prompts/entries/{entry_id}` |
| Put List | `PUT /api/prompts/lists/{list_id}` |
| Remove Entry | `DELETE /api/prompts/entries/{entry_id}` |
| Remove List | `DELETE /api/prompts/lists/{list_id}` |

## providers

| Operation | Method and path |
| --- | --- |
| Cancel | `DELETE /api/providers/{provider_id}/github/flows/{flow_id}` |
| Cancel Oauth | `DELETE /api/providers/{provider_id}/oauth/flows/{flow_id}` |
| Complete Oauth | `POST /api/providers/{provider_id}/oauth/flows/{flow_id}/complete` |
| Create Provider Config | `POST /api/providers/` |
| Delete Oauth | `DELETE /api/providers/{provider_id}/oauth` |
| Delete Provider Config | `DELETE /api/providers/{provider_id}` |
| Disconnect | `DELETE /api/providers/{provider_id}/github` |
| Get Model Catalog | `GET /api/providers/model-catalog` |
| Get Pricing Snapshot | `GET /api/providers/pricing` |
| Get Public Key | `GET /api/providers/public-key` |
| Get Subscription Usage | `GET /api/providers/{provider_id}/codex/usage` |
| List Connection Voices | `GET /api/providers/{provider_id}/voices` |
| List Openai Speech Models | `GET /api/providers/{provider_id}/speech-models` |
| List Provider Configs | `GET /api/providers/` |
| List Provider Model Capabilities | `POST /api/providers/model-capabilities` |
| List Provider Models | `POST /api/providers/models` |
| List Registry | `GET /api/providers/registry` |
| List Subscription Models | `GET /api/providers/{provider_id}/codex/models` |
| Load Served Window | `POST /api/providers/{provider_id}/served-window` |
| Migrate Provider Api Key | `PUT /api/providers/{provider_id}/api-key/migrate` |
| Oauth Status | `GET /api/providers/{provider_id}/oauth/flows/{flow_id}` |
| Poll | `POST /api/providers/{provider_id}/github/flows/{flow_id}/poll` |
| Start | `POST /api/providers/{provider_id}/github/start` |
| Start Oauth | `POST /api/providers/{provider_id}/oauth/start` |
| Test Provider | `POST /api/providers/test` |
| Update Provider Config | `PUT /api/providers/{provider_id}` |

## rag

| Operation | Method and path |
| --- | --- |
| Cancel Reembed | `POST /api/rag/reembed/cancel` |
| Create Knowledge Base | `POST /api/rag/knowledge-bases` |
| Delete Document | `DELETE /api/rag/documents/{document_id}` |
| Delete Knowledge Base | `DELETE /api/rag/knowledge-bases/{kb_id}` |
| Document File Signed | `GET /api/rag/documents/{document_id}/file-signed` |
| Document File Url | `GET /api/rag/documents/{document_id}/file-url` |
| Extract Text | `POST /api/rag/extract-text` |
| Folder Job Events | `POST /api/rag/linked-folder-jobs/{job_id}/events` |
| Folder Job Status | `GET /api/rag/linked-folder-jobs/{job_id}` |
| Job Events | `POST /api/rag/jobs/{job_id}/events` |
| Job Status | `GET /api/rag/jobs/{job_id}` |
| Link Kb Folder | `POST /api/rag/knowledge-bases/{kb_id}/linked-folders` |
| Link Project Folder | `POST /api/rag/projects/{project_id}/linked-folders` |
| Link Server Kb Folder | `POST /api/rag/knowledge-bases/{kb_id}/server-linked-folders` |
| Link Server Project Folder | `POST /api/rag/projects/{project_id}/server-linked-folders` |
| List All Uploaded Documents | `GET /api/rag/documents` |
| List Kb Documents | `GET /api/rag/knowledge-bases/{kb_id}/documents` |
| List Knowledge Bases | `GET /api/rag/knowledge-bases` |
| List Linked Folders | `GET /api/rag/linked-folders` |
| List Project Documents | `GET /api/rag/projects/{project_id}/documents` |
| List Server Source Folders | `GET /api/rag/server-source-folders` |
| List Thread Documents | `GET /api/rag/threads/{thread_id}/documents` |
| Rebuild Folder | `POST /api/rag/linked-folders/{folder_id}/rebuild` |
| Reembed Status | `GET /api/rag/reembed` |
| Search | `POST /api/rag/search` |
| Start Reembed | `POST /api/rag/reembed` |
| Sync Folder | `POST /api/rag/linked-folders/{folder_id}/sync` |
| Unlink Folder | `DELETE /api/rag/linked-folders/{folder_id}` |
| Update Knowledge Base | `PATCH /api/rag/knowledge-bases/{kb_id}` |
| Update Linked Folder | `PATCH /api/rag/linked-folders/{folder_id}` |
| Upload Kb Document | `POST /api/rag/knowledge-bases/{kb_id}/documents` |
| Upload Project Document | `POST /api/rag/projects/{project_id}/documents` |
| Upload Thread Document | `POST /api/rag/threads/{thread_id}/documents` |

## research-runs

| Operation | Method and path |
| --- | --- |
| Active Research Runs | `GET /api/chat/research-runs/active` |
| Approve Research Plan | `POST /api/chat/research-runs/{run_id}/approve` |
| Cancel Research Run | `POST /api/chat/research-runs/{run_id}/cancel` |
| Create Research Run | `POST /api/chat/research-runs` |
| Get Research Run | `GET /api/chat/research-runs/{run_id}` |
| Research Events | `POST /api/chat/research-runs/{run_id}/events` |
| Retry Research Run | `POST /api/chat/research-runs/{run_id}/retry` |
| Update Research Plan | `PUT /api/chat/research-runs/{run_id}/plan` |

## sandbox

| Operation | Method and path |
| --- | --- |
| Sandbox Capability | `GET /api/sandbox/capability` |

## scheduled-tasks

| Operation | Method and path |
| --- | --- |
| Create Scheduled Task | `POST /api/scheduled-tasks` |
| Delete Scheduled Task | `DELETE /api/scheduled-tasks/{task_id}` |
| Get Scheduled Task | `GET /api/scheduled-tasks/{task_id}` |
| List Scheduled Tasks | `GET /api/scheduled-tasks` |
| Run Scheduled Task Now | `POST /api/scheduled-tasks/{task_id}/run` |
| Scheduled Task Activity | `GET /api/scheduled-tasks/runs` |
| Update Scheduled Task | `PATCH /api/scheduled-tasks/{task_id}` |

## settings

| Operation | Method and path |
| --- | --- |
| Add Translate History Settings | `POST /api/settings/translate-history` |
| Claim Hub Source Notice | `POST /api/settings/hub/source-notice` |
| Clear Diffusion Accelerator Fallback | `DELETE /api/settings/diffusion-accelerator-fallback` |
| Clear Hugging Face Token | `DELETE /api/settings/hugging-face-token` |
| Clear Translate History Settings | `DELETE /api/settings/translate-history` |
| Delete Chat Background Settings | `DELETE /api/settings/chat-background` |
| Delete Custom Generation Preset | `DELETE /api/settings/generation-presets/{kind}/custom` |
| Delete Igpu Carveout Notice Dismiss | `DELETE /api/settings/igpu-carveout-notice/dismiss` |
| Delete Translate History Entry Settings | `DELETE /api/settings/translate-history/{entry_id}` |
| Export Debug Logs | `GET /api/settings/debug/logs/export` |
| Get Cache Breakdown | `GET /api/settings/caches/{key}/breakdown` |
| Get Caches | `GET /api/settings/caches` |
| Get Chat Background Image | `GET /api/settings/chat-background/image` |
| Get Chat Background Settings | `GET /api/settings/chat-background` |
| Get Chat Image Swap Setting | `GET /api/settings/chat-image-swap` |
| Get Chat Memory | `GET /api/settings/chat-memory` |
| Get Chat Preferences | `GET /api/settings/chat-preferences` |
| Get Client Preferences Settings | `GET /api/settings/client-preferences` |
| Get Coding Agents | `GET /api/settings/coding-agents` |
| Get Cors Origins | `GET /api/settings/cors-origins` |
| Get Current Date Prompt | `GET /api/settings/current-date-prompt` |
| Get Debug Log | `GET /api/settings/debug/logs` |
| Get Debug Log Sources | `GET /api/settings/debug/logs/sources` |
| Get Developer Mode | `GET /api/settings/developer-mode` |
| Get Diffusion Accelerator Fallback | `GET /api/settings/diffusion-accelerator-fallback` |
| Get Download Speed Limit | `GET /api/settings/download-speed-limit` |
| Get Download Transport | `GET /api/settings/download-transport` |
| Get Embedding Model | `GET /api/settings/embedding-model` |
| Get First Token Timeout | `GET /api/settings/first-token-timeout` |
| Get Helper Precache | `GET /api/settings/helper-precache` |
| Get Hub | `GET /api/settings/hub` |
| Get Hugging Face Cache | `GET /api/settings/hugging-face-cache` |
| Get Hugging Face Token | `GET /api/settings/hugging-face-token` |
| Get Igpu Carveout Notice | `GET /api/settings/igpu-carveout-notice` |
| Get Image Generation Preset Settings | `GET /api/settings/generation-presets/image` |
| Get Keyless Api Access | `GET /api/settings/keyless-api-access` |
| Get Lan Access | `GET /api/settings/lan-access` |
| Get Last Local Model | `GET /api/settings/last-local-model` |
| Get Learned Memory | `GET /api/settings/learned-memory` |
| Get Llama Cpp Path | `GET /api/settings/llama-cpp-path` |
| Get Managed Provider Urls | `GET /api/settings/managed-provider-urls` |
| Get Mcp Access | `GET /api/settings/mcp-access` |
| Get Ml Warmup | `GET /api/settings/ml-warmup` |
| Get Model Aliases Setting | `GET /api/settings/model-aliases` |
| Get Model Memory | `GET /api/settings/model-memory` |
| Get Model Sampling Defaults Route | `GET /api/settings/model-sampling-defaults` |
| Get Multi Model | `GET /api/settings/multi-model` |
| Get Onboarding Settings | `GET /api/settings/onboarding` |
| Get Openai Auto Switch | `GET /api/settings/openai-auto-switch` |
| Get Openai Auto Switch Overrides | `GET /api/settings/openai-auto-switch/overrides` |
| Get Personalization Settings | `GET /api/settings/personalization` |
| Get Pinned Models | `GET /api/settings/pinned-models` |
| Get Preview Sharing | `GET /api/settings/preview-sharing` |
| Get Projects Home | `GET /api/settings/projects-home` |
| Get Remote Access | `GET /api/settings/remote-access` |
| Get Sandbox Prepare | `GET /api/settings/sandbox/prepare` |
| Get Sandbox Setup | `GET /api/settings/sandbox/setup` |
| Get Sandbox Status | `GET /api/settings/sandbox` |
| Get Stt Device Setting | `GET /api/settings/stt-device` |
| Get Systemone Settings | `GET /api/settings/systemone` |
| Get Tool Result Limit | `GET /api/settings/tool-result-limit` |
| Get Training Preset Settings | `GET /api/settings/generation-presets/training` |
| Get Translate History Settings | `GET /api/settings/translate-history` |
| Get Trusted Tool Folders Setting | `GET /api/settings/trusted-tool-folders` |
| Get Upload Limit | `GET /api/settings/upload-limit` |
| Get Video Generation Preset Settings | `GET /api/settings/generation-presets/video` |
| Get Vram Budget | `GET /api/settings/vram-budget` |
| Import Translate History Settings | `POST /api/settings/translate-history/import` |
| List Systemone Connections | `GET /api/settings/systemone/connections` |
| Migrate Chat Preferences | `POST /api/settings/chat-preferences/migrate` |
| Migrate Hugging Face Token | `PUT /api/settings/hugging-face-token/migrate` |
| Post Igpu Carveout Notice Dismiss | `POST /api/settings/igpu-carveout-notice/dismiss` |
| Post Xet Notice Reserve | `POST /api/settings/xet-notice/reserve` |
| Purge Caches Endpoint | `POST /api/settings/caches/purge` |
| Put Learned Memory | `PUT /api/settings/learned-memory` |
| Reset Embedding Model | `DELETE /api/settings/embedding-model` |
| Resolve Embedding Model | `GET /api/settings/embedding-model/resolve` |
| Resolve Systemone Download | `GET /api/settings/systemone/resolve` |
| Restart Lan Access Route | `POST /api/settings/lan-access/restart` |
| Restart Remote Access Route | `POST /api/settings/remote-access/restart` |
| Rotate Preview Links | `POST /api/settings/preview-links/rotate` |
| Start Lan Access Route | `POST /api/settings/lan-access/start` |
| Start Remote Access Route | `POST /api/settings/remote-access/start` |
| Start Sandbox Prepare | `POST /api/settings/sandbox/prepare` |
| Start Sandbox Setup | `POST /api/settings/sandbox/setup` |
| Stop Lan Access Route | `POST /api/settings/lan-access/stop` |
| Stop Remote Access Route | `POST /api/settings/remote-access/stop` |
| Unload Embedding Model | `POST /api/settings/embedding-model/unload` |
| Unload Systemone Model | `POST /api/settings/systemone/unload` |
| Update Chat Background Image | `PUT /api/settings/chat-background/image` |
| Update Chat Background Settings | `PUT /api/settings/chat-background` |
| Update Chat Image Swap Setting | `PUT /api/settings/chat-image-swap` |
| Update Chat Memory | `PUT /api/settings/chat-memory` |
| Update Chat Preferences | `PUT /api/settings/chat-preferences` |
| Update Client Preferences Settings | `PUT /api/settings/client-preferences` |
| Update Cors Origins | `PATCH /api/settings/cors-origins` |
| Update Current Date Prompt | `PUT /api/settings/current-date-prompt` |
| Update Developer Mode | `PUT /api/settings/developer-mode` |
| Update Download Speed Limit | `PUT /api/settings/download-speed-limit` |
| Update Download Transport | `PUT /api/settings/download-transport` |
| Update Embedding Device | `PUT /api/settings/embedding-model/device` |
| Update Embedding Model | `PUT /api/settings/embedding-model` |
| Update First Token Timeout | `PUT /api/settings/first-token-timeout` |
| Update Helper Precache | `PUT /api/settings/helper-precache` |
| Update Hub | `PUT /api/settings/hub` |
| Update Hub Source | `PUT /api/settings/hub/source` |
| Update Hugging Face Cache | `PUT /api/settings/hugging-face-cache` |
| Update Hugging Face Token | `PUT /api/settings/hugging-face-token` |
| Update Image Generation Preset Settings | `PUT /api/settings/generation-presets/image` |
| Update Keyless Api Access | `PUT /api/settings/keyless-api-access` |
| Update Lan Access Addresses | `PUT /api/settings/lan-access/addresses` |
| Update Lan Access Auto Start | `PUT /api/settings/lan-access/auto-start` |
| Update Lan Access Port | `PUT /api/settings/lan-access/port` |
| Update Last Local Model | `PUT /api/settings/last-local-model` |
| Update Llama Cpp Path | `PUT /api/settings/llama-cpp-path` |
| Update Managed Provider Urls | `PUT /api/settings/managed-provider-urls` |
| Update Mcp Access | `PUT /api/settings/mcp-access` |
| Update Ml Warmup | `PUT /api/settings/ml-warmup` |
| Update Model Aliases Setting | `PUT /api/settings/model-aliases` |
| Update Model Memory | `PUT /api/settings/model-memory` |
| Update Model Sampling Defaults Route | `PUT /api/settings/model-sampling-defaults` |
| Update Multi Model | `PUT /api/settings/multi-model` |
| Update Onboarding Settings | `PUT /api/settings/onboarding` |
| Update Openai Auto Switch | `PUT /api/settings/openai-auto-switch` |
| Update Openai Auto Switch Override | `PUT /api/settings/openai-auto-switch/overrides` |
| Update Personalization Settings | `PUT /api/settings/personalization` |
| Update Pinned Models | `PUT /api/settings/pinned-models` |
| Update Preview Sharing | `PUT /api/settings/preview-sharing` |
| Update Projects Home | `PUT /api/settings/projects-home` |
| Update Remote Access Allow | `PUT /api/settings/remote-access/allow` |
| Update Remote Access Auto Start | `PUT /api/settings/remote-access/auto-start` |
| Update Sandbox Settings | `PUT /api/settings/sandbox` |
| Update Stt Device Setting | `PUT /api/settings/stt-device` |
| Update Systemone Settings | `PUT /api/settings/systemone` |
| Update Tool Result Limit | `PUT /api/settings/tool-result-limit` |
| Update Training Preset Settings | `PUT /api/settings/generation-presets/training` |
| Update Trusted Tool Folders Setting | `PUT /api/settings/trusted-tool-folders` |
| Update Upload Limit | `PUT /api/settings/upload-limit` |
| Update Video Generation Preset Settings | `PUT /api/settings/generation-presets/video` |
| Update Vram Budget | `PUT /api/settings/vram-budget` |
| Upsert Custom Image Generation Preset | `PUT /api/settings/generation-presets/image/custom` |
| Upsert Custom Training Preset | `PUT /api/settings/generation-presets/training/custom` |
| Upsert Custom Video Generation Preset | `PUT /api/settings/generation-presets/video/custom` |
| Validate Systemone Settings | `POST /api/settings/systemone/validate` |

## skills

| Operation | Method and path |
| --- | --- |
| Create Skill Route | `POST /api/skills` |
| Delete Skill Route | `DELETE /api/skills/{name}` |
| Export Skill Route | `GET /api/skills/{name}/export` |
| Get Skill | `GET /api/skills/{name}` |
| Get Skills | `GET /api/skills` |
| Import Skill Route | `POST /api/skills/import` |
| Update All Skills Enabled | `PUT /api/skills` |
| Update Skill Enabled | `PUT /api/skills/{name}/enabled` |
| Update Skill Route | `PUT /api/skills/{name}` |

## studio

| Operation | Method and path |
| --- | --- |
| Desktop Shutdown Server | `POST /api/desktop/shutdown` |
| Get Disk Space | `GET /api/system/disk` |
| Get Gpu Visibility | `GET /api/system/gpu-visibility` |
| Get Hardware Info | `GET /api/system/hardware` |
| Get System Info | `GET /api/system` |
| Health Check | `GET /api/health` |
| Liveness Check | `GET /api/liveness` |
| Shutdown Server | `POST /api/shutdown` |
| Studio Download Transport Capabilities | `GET /api/studio/download-transport-capabilities` |
| Studio Install Source | `GET /api/studio/install-source` |
| Studio Release Notes | `GET /api/studio/release-notes` |
| Studio Update Status | `GET /api/studio/update-status` |

## system

| Operation | Method and path |
| --- | --- |
| Get Live Counters | `GET /api/system/live` |

## systemone

| Operation | Method and path |
| --- | --- |
| System One | `POST /v1/systemone` |

## training

| Operation | Method and path |
| --- | --- |
| Acknowledge Training Start Request | `POST /api/train/start-requests/{start_request_id}/acknowledge` |
| Cancel Training Start Request | `POST /api/train/start-requests/{start_request_id}/cancel` |
| Delete Diffusion Dataset Image | `DELETE /api/train/diffusion/dataset/{name}/image/{filename}` |
| Diffusion Training Info | `GET /api/train/diffusion/info` |
| Diffusion Training Status | `GET /api/train/diffusion/status` |
| Get Diffusion Dataset Image | `GET /api/train/diffusion/dataset/{name}/image/{filename}` |
| Get Diffusion Training Run | `GET /api/train/diffusion/runs/{job_id}` |
| Get Diffusion Training Sample | `GET /api/train/diffusion/runs/{job_id}/sample` |
| Get Drafter Capability | `GET /api/train/drafter-capability` |
| Get Hardware Utilization | `GET /api/train/hardware` |
| Get Offload State | `GET /api/train/offload` |
| Get Parallel Capabilities | `GET /api/train/parallel/capabilities` |
| Get Training Metrics | `GET /api/train/metrics` |
| Get Training Start Request | `GET /api/train/start-requests/{start_request_id}` |
| Get Training Status | `GET /api/train/status` |
| Get Visible Hardware Utilization | `GET /api/train/hardware/visible` |
| Import Diffusion Dataset Example | `POST /api/train/diffusion/dataset/import-example` |
| List Diffusion Dataset Examples | `GET /api/train/diffusion/dataset-examples` |
| List Diffusion Dataset Images | `GET /api/train/diffusion/dataset/{name}/images` |
| List Diffusion Training Runs | `GET /api/train/diffusion/runs` |
| Plan Parallel Training | `POST /api/train/parallel/plan` |
| Reset Training | `POST /api/train/reset` |
| Set Diffusion Dataset Caption | `PUT /api/train/diffusion/dataset/{name}/caption/{filename}` |
| Start Diffusion Training | `POST /api/train/diffusion/start` |
| Start Training | `POST /api/train/start` |
| Stop Diffusion Training | `POST /api/train/diffusion/stop` |
| Stop Training | `POST /api/train/stop` |
| Stream Training Progress | `POST /api/train/progress` |
| Token Preview | `POST /api/train/token-preview` |
| Upload Diffusion Dataset | `POST /api/train/diffusion/dataset` |

## training-history

| Operation | Method and path |
| --- | --- |
| Delete Training Run | `DELETE /api/train/runs/{run_id}` |
| Get Training Run Detail | `GET /api/train/runs/{run_id}` |
| List Training Runs | `GET /api/train/runs` |
| Update Training Run | `PATCH /api/train/runs/{run_id}` |

## whisper

| Operation | Method and path |
| --- | --- |
| Whisper Update Status | `GET /api/whisper/update-status` |

## youtube

| Operation | Method and path |
| --- | --- |
| Get Transcript | `POST /api/youtube/transcript` |
