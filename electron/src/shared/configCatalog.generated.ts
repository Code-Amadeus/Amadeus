// Generated from config/catalog/**/*.json. Run npm run generate:config; do not edit.
import type { CatalogGroup } from './configCatalog.js'
export const catalogGroups: CatalogGroup[] = [
  {
    "id": "character_identity",
    "title": {
      "en-US": "Character identity",
      "zh-CN": "角色身份"
    },
    "description": {
      "en-US": "Character selection applies when the backend starts; the Kurisu Japanese persona can also update live.",
      "zh-CN": "角色选择在后端启动时生效；栗栖日文人格也可实时更新。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "AMADEUS_CHARACTER_ID": {
        "type": "string",
        "title": {
          "en-US": "Character",
          "zh-CN": "角色"
        },
        "default": "kurisu",
        "setting": "CHARACTER_ID",
        "identifier": true,
        "example_active": true
      },
      "AMADEUS_MAIN_CHAT_CHARACTER_PROMPT_JA": {
        "type": "string",
        "title": {
          "en-US": "Kurisu Japanese persona override",
          "zh-CN": "红莉栖日语人格覆盖"
        },
        "default": "",
        "setting": "MAIN_CHAT_CHARACTER_PROMPT_JA",
        "runtime_key": "main_chat_character_prompt_ja",
        "apply": "host",
        "allow_empty": true,
        "trim": true,
        "max_length": 8192
      }
    }
  },
  {
    "id": "desktop_extensions",
    "title": {
      "en-US": "Extension downloads",
      "zh-CN": "插件下载"
    },
    "description": {
      "en-US": "Only wheel downloads use this mirror. The index always comes from the official repository.",
      "zh-CN": "镜像只用于下载 wheel，目录索引始终来自官方仓库。"
    },
    "desktop": true,
    "apply": "frontend",
    "config": {
      "AMADEUS_EXTENSION_ARTIFACT_MIRROR": {
        "type": "url",
        "title": {
          "en-US": "Artifact mirror base URL",
          "zh-CN": "产物镜像根地址"
        },
        "description": {
          "en-US": "Optional HTTPS directory serving <sha256>/<wheel filename>. Empty uses the original artifact URL.",
          "zh-CN": "可选 HTTPS 目录，按 <sha256>/<wheel 文件名> 提供文件。留空使用原始下载地址。"
        },
        "default": "",
        "scope": "desktop",
        "schemes": [
          "https"
        ],
        "allow_empty": true,
        "max_length": 2048
      }
    }
  },
  {
    "id": "desktop_interface",
    "title": {
      "en-US": "Desktop interface",
      "zh-CN": "桌面界面"
    },
    "description": {
      "en-US": "Choose the visual style and language used across the Electron frontend.",
      "zh-CN": "选择 Electron 前端使用的界面风格和语言。"
    },
    "desktop": true,
    "apply": "frontend",
    "config": {
      "AMADEUS_UI_LOCALE": {
        "type": "enum",
        "title": {
          "en-US": "Console language",
          "zh-CN": "控制台语言"
        },
        "default": "en-US",
        "description": {
          "en-US": "Controls Electron navigation, Settings, and capability status pages.",
          "zh-CN": "控制 Electron 导航、设置页和能力状态页的显示语言。"
        },
        "scope": "desktop",
        "options": [
          {
            "value": "en-US",
            "label": {
              "en-US": "English",
              "zh-CN": "English"
            }
          },
          {
            "value": "zh-CN",
            "label": {
              "en-US": "Simplified Chinese",
              "zh-CN": "简体中文"
            }
          }
        ]
      },
      "AMADEUS_UI_THEME": {
        "type": "enum",
        "title": {
          "en-US": "Interface theme",
          "zh-CN": "界面主题"
        },
        "default": "wallpaper-slice",
        "scope": "desktop",
        "options": [
          {
            "value": "classic",
            "label": {
              "en-US": "Classic light",
              "zh-CN": "经典浅色"
            },
            "description": {
              "en-US": "Clean neutral desktop palette.",
              "zh-CN": "简洁、中性的桌面配色。"
            }
          },
          {
            "value": "wallpaper-slice",
            "label": {
              "en-US": "Wallpaper slice",
              "zh-CN": "壁纸切片"
            },
            "description": {
              "en-US": "Dark translucent surfaces inspired by the Wallpaper Slice.",
              "zh-CN": "以壁纸切片为灵感的深色半透明界面。"
            }
          }
        ],
        "extension_selection": {
          "kind": "theme"
        }
      }
    }
  },
  {
    "id": "desktop_startup",
    "title": {
      "en-US": "Startup",
      "zh-CN": "启动"
    },
    "description": {
      "en-US": "Quit and reopen Amadeus to apply. Wallpaper is always available in the sidebar.",
      "zh-CN": "完全退出并重新打开 Amadeus 后生效。你也随时可以通过侧栏的 Wallpaper 切换壁纸模式。"
    },
    "desktop": true,
    "apply": "desktop_restart",
    "config": {
      "AMADEUS_WINDOWS_STARTUP_MODE": {
        "type": "enum",
        "title": {
          "en-US": "Startup mode",
          "zh-CN": "启动方式"
        },
        "default": "window",
        "description": {
          "en-US": "Choose whether to open the control panel first or enter wallpaper directly.",
          "zh-CN": "选择启动时先打开控制台，还是直接进入壁纸模式。"
        },
        "scope": "desktop",
        "options": [
          {
            "value": "window",
            "label": {
              "en-US": "Open control panel first",
              "zh-CN": "先打开控制台"
            }
          },
          {
            "value": "wallpaper",
            "label": {
              "en-US": "Enter wallpaper directly",
              "zh-CN": "直接进入壁纸"
            }
          }
        ]
      },
      "AMADEUS_WALLPAPER_DRAGGABLE_CONTROLS": {
        "type": "boolean",
        "title": {
          "en-US": "Draggable wallpaper controls",
          "zh-CN": "可拖动的壁纸控件"
        },
        "default": false,
        "description": {
          "en-US": "Optional on Windows: spread the transparent wallpaper controls window across the display so the Work status button and task card can be dragged anywhere on it. Drag a control to move it; right-click it to return to the authored position. Positions are stored in the wallpaper window's local storage.",
          "zh-CN": "Windows 可选功能：让透明壁纸控件窗口铺满整个显示器，从而可以把 Work 状态按钮和任务卡片拖到屏幕任意位置。拖动控件即可移动，右键控件恢复默认位置。位置保存在壁纸窗口的本地存储中。"
        },
        "scope": "desktop"
      }
    }
  },
  {
    "id": "auip_interaction",
    "title": {
      "en-US": "AI application interaction",
      "zh-CN": "AI 应用交互"
    },
    "description": {
      "en-US": "Choose whether Amadeus joins AUIP applications from conversation. Creating, opening and manually using apps stays available.",
      "zh-CN": "选择 Amadeus 是否从对话中参与 AUIP 应用。创建、打开和手动使用应用始终可用。"
    },
    "desktop": true,
    "apply": "host",
    "config": {
      "AUIP_INTERACTION_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Let Amadeus interact with applications",
          "zh-CN": "允许 Amadeus 与应用交互"
        },
        "description": {
          "en-US": "When off, chat stops evaluating AUIP and Amadeus starts no new application sessions. If applications are already open, they keep working and chat can still direct them until the last one ends; turning it back on cancels the pending shutdown. Saved across restarts.",
          "zh-CN": "关闭后，聊天不再评估 AUIP，Amadeus 也不再启动新的应用会话。若已有应用在运行，它们可继续使用，聊天仍可操作，直到最后一个结束；重新开启会取消待关闭状态。跨重启保存。"
        },
        "default": true,
        "runtime_key": "auip_interaction_enabled"
      }
    }
  },
  {
    "id": "auip_artifact_style",
    "title": {
      "en-US": "Artifact appearance",
      "zh-CN": "产物外观"
    },
    "description": {
      "en-US": "A shared visual language for newly authored AUIP apps; each app keeps its own content and layout.",
      "zh-CN": "为新创作的 AUIP 应用提供共享的视觉语言；各应用保留自己的内容和布局。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "AUIP_ARTIFACT_STYLE_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Use Amadeus style",
          "zh-CN": "使用 Amadeus 样式"
        },
        "default": true,
        "example_active": true,
        "description": {
          "en-US": "After a backend restart, provide the style guide and CSS for future AUIP creation. Existing apps keep their design; explicit user design requests take priority.",
          "zh-CN": "后端重启后，为今后的 AUIP 创建提供样式指南和 CSS；已有应用保留其设计，明确的用户设计要求优先。"
        }
      }
    }
  },
  {
    "id": "vts_compatibility",
    "title": {
      "en-US": "VTube Studio compatibility",
      "zh-CN": "VTube Studio 兼容"
    },
    "description": {
      "en-US": "Optional downstream mouth-signal and parameter forwarding. SpriteForge browser animation remains independent of this compatibility path.",
      "zh-CN": "可选的下游口型信号与参数转发；SpriteForge 浏览器动画独立于此兼容路径。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "VTS_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Enable compatibility output",
          "zh-CN": "启用兼容输出"
        },
        "default": false,
        "example_active": true
      },
      "VTS_WS_URL": {
        "type": "url",
        "title": {
          "en-US": "WebSocket URL",
          "zh-CN": "WebSocket 地址"
        },
        "default": "ws://127.0.0.1:8001",
        "schemes": [
          "ws",
          "wss"
        ],
        "example_active": true
      },
      "VTS_TOKEN_FILE": {
        "type": "path",
        "title": {
          "en-US": "Authentication token file",
          "zh-CN": "认证令牌文件"
        },
        "default": "vts_auth_token.json",
        "example_active": true,
        "description": {
          "en-US": "Local token cache path; the token itself is never shown in Settings.",
          "zh-CN": "本地令牌缓存路径；设置页面不会显示令牌本身。"
        }
      }
    }
  },
  {
    "id": "memory",
    "title": {
      "en-US": "Memory",
      "zh-CN": "记忆"
    },
    "description": {
      "en-US": "Saved notes are stored on this device and can be managed in the Memory panel. Changes apply after restarting the backend.",
      "zh-CN": "记忆笔记保存在本机，可在记忆面板手动管理。设置在后端重启后生效。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "AMADEUS_MEMORY_USE_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Let the character look up memories",
          "zh-CN": "允许角色查阅记忆"
        },
        "description": {
          "en-US": "Look up saved notes and eligible chat history when needed. A cloud character’s model provider may receive candidate excerpts for selection and the evidence used to reply.",
          "zh-CN": "按需查阅已有笔记和获准的会话原话。使用云端角色时，候选摘录可能发给该角色的模型服务商进行筛选，入选依据也会发给服务商用于回答。"
        },
        "default": false
      },
      "AMADEUS_MEMORY_EXTRACTION_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Automatically build memories from new chats",
          "zh-CN": "从新对话自动积累记忆"
        },
        "description": {
          "en-US": "Index eligible new messages locally. With your DeepSeek API key configured, DeepSeek Flash at api.deepseek.com receives their text, speaker roles, and record times to suggest memories in the background. This can run even when character lookup is off.",
          "zh-CN": "将获准的新消息纳入本地记忆索引。配置 DeepSeek API 密钥后，后台会发送这些消息的原文、说话者角色和记录时间给 DeepSeek Flash（api.deepseek.com）生成记忆建议。角色查阅关闭时，此项也可独立运行。"
        },
        "default": false
      }
    }
  },
  {
    "id": "presentation",
    "title": {
      "en-US": "Language & captions",
      "zh-CN": "语言与字幕"
    },
    "description": {
      "en-US": "Desktop settings are saved across restarts and applied to the current runtime immediately when possible.",
      "zh-CN": "桌面设置会跨重启保存，并在条件允许时立即应用到当前运行时。"
    },
    "desktop": true,
    "apply": "host",
    "config": {
      "AMADEUS_PRESENTATION_LOCALE": {
        "type": "enum",
        "title": {
          "en-US": "Slice Language",
          "zh-CN": "过程信息语言"
        },
        "default": "en-US",
        "description": {
          "en-US": "Language for process cards and Provider summaries",
          "zh-CN": "过程卡片和服务提供方摘要使用的语言"
        },
        "scope": "session",
        "runtime_key": "presentation_locale",
        "options": [
          "en-US",
          "zh-CN",
          "ja-JP"
        ]
      },
      "AMADEUS_SUBTITLE_TRANSLATION_LANGUAGE": {
        "type": "enum",
        "title": {
          "en-US": "Subtitle translation language",
          "zh-CN": "字幕翻译语言"
        },
        "description": {
          "en-US": "Shared by Chat and ordinary Wallpaper subtitles. VN subtitles keep their own translation policy.",
          "zh-CN": "Chat 和普通壁纸字幕共用；VN 字幕保持独立的翻译策略。"
        },
        "default": "zh-CN",
        "scope": "session",
        "runtime_key": "subtitle_translation_language",
        "options": [
          {
            "value": "zh-CN",
            "label": {
              "en-US": "Simplified Chinese",
              "zh-CN": "简体中文"
            }
          },
          {
            "value": "en-US",
            "label": {
              "en-US": "English",
              "zh-CN": "English"
            }
          }
        ],
        "example_active": true
      },
      "AMADEUS_CHAT_TRANSLATION_SUBTITLES_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Chat Translation Subtitles",
          "zh-CN": "聊天翻译字幕"
        },
        "default": false,
        "description": {
          "en-US": "Show translations below completed Japanese assistant messages in the selected subtitle language. Display-only; never added to conversation history.",
          "zh-CN": "在完成的日语助手消息下显示所选语言的译文。仅用于显示，不会写入对话历史。"
        },
        "scope": "session",
        "runtime_key": "chat_translation_subtitles_enabled",
        "true_values": [
          "1",
          "true",
          "yes",
          "on"
        ]
      },
      "AMADEUS_WALLPAPER_CAPTION_MODE": {
        "type": "enum",
        "title": {
          "en-US": "Wallpaper Caption Mode",
          "zh-CN": "壁纸字幕模式"
        },
        "description": {
          "en-US": "Choose translated, source, bilingual, or no captions",
          "zh-CN": "选择译文、原文、双语或关闭字幕"
        },
        "scope": "session",
        "runtime_key": "wallpaper_caption_mode",
        "options": [
          "translated",
          "source",
          "bilingual",
          "off"
        ],
        "computed_default": true,
        "example": "translated"
      }
    }
  },
  {
    "id": "graphics_budget",
    "title": {
      "en-US": "Rendering budget",
      "zh-CN": "渲染设置"
    },
    "description": {
      "en-US": "Shared by character rendering and wallpaper surfaces.",
      "zh-CN": "角色渲染和壁纸画面共用这些设置。"
    },
    "desktop": true,
    "config": {
      "GRAPHICS_PROFILE": {
        "type": "enum",
        "title": {
          "en-US": "Graphics profile",
          "zh-CN": "图形预设"
        },
        "options": [
          {
            "value": "standard",
            "label": {
              "en-US": "Standard · 60 FPS, native pixel density",
              "zh-CN": "标准 · 60 FPS，原生像素密度"
            }
          },
          {
            "value": "power_saving",
            "label": {
              "en-US": "Power saving · 30 FPS, up to 1.5× pixel density",
              "zh-CN": "节能 · 30 FPS，像素密度最高 1.5×"
            }
          },
          {
            "value": "custom",
            "label": {
              "en-US": "Custom",
              "zh-CN": "自定义"
            }
          }
        ],
        "description": {
          "en-US": "Choose animation smoothness and GPU load. Custom values are preserved when using a preset.",
          "zh-CN": "按动画流畅度与 GPU 负载选择预设；切换预设不会清除自定义数值。"
        },
        "example_active": true,
        "default": "standard"
      },
      "RENDER_MAX_FPS": {
        "type": "integer",
        "title": {
          "en-US": "Frame-rate limit",
          "zh-CN": "帧率上限"
        },
        "min": 10,
        "max": 240,
        "step": 1,
        "description": {
          "en-US": "10–240 FPS. This is a ceiling, not a guaranteed frame rate.",
          "zh-CN": "范围 10–240 FPS。这是上限，不代表实际能达到的帧率。"
        },
        "example_active": true,
        "default": 30
      },
      "RENDER_MAX_RESOLUTION": {
        "type": "number",
        "title": {
          "en-US": "Pixel-density limit",
          "zh-CN": "像素密度上限"
        },
        "min": 0.25,
        "max": 4,
        "step": 0.25,
        "description": {
          "en-US": "0.25–4.0×, capped by the display’s native pixel density. Lower values reduce GPU work but may soften the image.",
          "zh-CN": "范围 0.25–4.0×，不超过显示器原生像素密度。调低可减少 GPU 负载，但画面可能变模糊。"
        },
        "example_active": true,
        "default": 1.5
      },
      "RENDER_POSE_FADE_MS": {
        "type": "integer",
        "title": {
          "en-US": "Pose-release cross-fade",
          "zh-CN": "姿势释放淡入淡出"
        },
        "min": 0,
        "max": 2000,
        "step": 50,
        "description": {
          "en-US": "0–2000 ms. Fades out the previous pose on release. Transition frames registered for that pair of poses play first. Set to 0 to disable the fade. Restart the backend and reopen the render surface to apply.",
          "zh-CN": "姿势退场时淡出上一画面，范围 0–2000 毫秒。已为这对起止姿势登记的过渡帧优先播放。设为 0 可关闭淡化。重启后端并重新打开渲染画面后生效。"
        },
        "default": 200
      },
      "RENDER_POSE_RELEASE_REVERSE": {
        "type": "boolean",
        "title": {
          "en-US": "Reverse the entry clip on release",
          "zh-CN": "退场时倒放进入片段"
        },
        "default": false,
        "description": {
          "en-US": "Experimental. Reverse a completed entry only when the return to standing lacks a dedicated transition. Uses static frames. The fade setting is independent. Restart the backend and reopen the render surface to apply.",
          "zh-CN": "实验功能。仅在缺少专用退场动画、入场片段已播完时，用静态帧倒放回到站姿。淡化时长独立生效。重启后端并重新打开渲染画面后生效。"
        }
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "graphics_frame_source",
    "title": {
      "en-US": "Animation frame source",
      "zh-CN": "动画帧源"
    },
    "description": {
      "en-US": "Automatic uses the matched video package when the renderer supports it. Older packs keep the static BC7 path. Restart the backend and reopen render surfaces after saving.",
      "zh-CN": "自动模式在素材包匹配且渲染设备支持时使用视频；旧包继续走静态 BC7 路线。保存后重启后端并重新打开渲染窗口。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "RENDER_FRAME_SOURCE": {
        "type": "enum",
        "title": {
          "en-US": "Frame source",
          "zh-CN": "帧源选择"
        },
        "default": "auto",
        "options": [
          {
            "value": "auto",
            "label": {
              "en-US": "Automatic · video when available",
              "zh-CN": "自动 · 可用时优先视频"
            }
          },
          {
            "value": "static",
            "label": {
              "en-US": "Static frames · compatibility",
              "zh-CN": "静态帧 · 兼容模式"
            }
          }
        ],
        "description": {
          "en-US": "Without a compatible video package or decoder, automatic mode retains the existing static path and resource policy.",
          "zh-CN": "没有兼容的视频包或解码器时，自动模式保留原有静态路径与资源策略。"
        }
      },
      "RENDER_FRAME_BUDGET_MIB": {
        "type": "enum",
        "title": {
          "en-US": "Frame cache budget",
          "zh-CN": "帧缓存预算"
        },
        "default": "auto",
        "options": [
          {
            "value": "auto",
            "label": {
              "en-US": "Automatic · video 384 MiB / static 2 GiB",
              "zh-CN": "自动 · 视频 384 MiB / 静态 2 GiB"
            }
          },
          {
            "value": "384",
            "label": {
              "en-US": "384 MiB",
              "zh-CN": "384 MiB"
            }
          },
          {
            "value": "768",
            "label": {
              "en-US": "768 MiB",
              "zh-CN": "768 MiB"
            }
          },
          {
            "value": "2048",
            "label": {
              "en-US": "2048 MiB",
              "zh-CN": "2048 MiB"
            }
          }
        ],
        "description": {
          "en-US": "Bounds retained static-frame CPU and GPU payloads, not the entire application or decoder memory. Explicit overrides apply to both sources.",
          "zh-CN": "限制静态帧保留的 CPU 与 GPU 数据，不代表整个应用或解码器的总内存。手动指定的预算对两种帧源都生效。"
        }
      }
    }
  },
  {
    "id": "graphics_sampling",
    "title": {
      "en-US": "Texture loading",
      "zh-CN": "纹理加载"
    },
    "description": {
      "en-US": "Reduce repeated texture conversion while keeping the memory budget bounded.",
      "zh-CN": "在限制纹理内存预算的同时，减少重复转码。"
    },
    "desktop": true,
    "config": {
      "RENDER_TEXTURE_SAMPLING": {
        "type": "boolean",
        "title": {
          "en-US": "Sample animation textures",
          "zh-CN": "启用动画纹理采样"
        },
        "computed_default": true,
        "example": false,
        "description": {
          "en-US": "Skip source frames above the selected frame rate. On by default at 60 FPS; explicit choices are preserved. Restart the backend and reopen the character or wallpaper to apply.",
          "zh-CN": "跳过所选帧率下用不到的源帧。60 FPS 默认开启，保留手动选择。重启后端并重新打开角色或壁纸后生效。"
        }
      },
      "RENDER_BC7_CACHE": {
        "type": "boolean",
        "title": {
          "en-US": "Reuse converted textures on disk",
          "zh-CN": "复用磁盘中的已转码纹理"
        },
        "example": false,
        "description": {
          "en-US": "Builds a local cache as animations play, targeting 4 GiB of disk space. Reduces repeated conversion on supported wallpaper GPUs. Requires a backend restart.",
          "zh-CN": "随动画播放建立本地缓存，磁盘空间目标为 4 GiB。在支持的壁纸渲染设备上减少重复转码，重启后端后生效。"
        },
        "default": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "anthropic",
    "title": {
      "en-US": "Anthropic (Claude)",
      "zh-CN": "Anthropic (Claude)"
    },
    "description": {
      "en-US": "Native Anthropic Messages API for Main Chat. Supports Claude 4.7-generation and later models. The API key is shared with the ACP Claude preset.",
      "zh-CN": "主聊天使用的原生 Anthropic Messages API。支持 Claude 4.7 代及之后的模型。API 密钥与 ACP Claude 预设共用。"
    },
    "desktop": true,
    "config": {
      "ANTHROPIC_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true,
        "example_active": false
      },
      "ANTHROPIC_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "Base URL",
          "zh-CN": "基础 URL"
        },
        "description": {
          "en-US": "Leave empty for the official Anthropic endpoint.",
          "zh-CN": "留空则使用 Anthropic 官方端点。"
        },
        "default": "",
        "schemes": [
          "http",
          "https"
        ],
        "allow_empty": true,
        "example_active": false
      },
      "ANTHROPIC_MODEL_NAME": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "claude-sonnet-5-5",
        "example_active": true
      },
      "ANTHROPIC_EFFORT": {
        "type": "enum",
        "title": {
          "en-US": "Effort",
          "zh-CN": "推理强度"
        },
        "default": "low",
        "options": [
          "low",
          "medium",
          "high",
          "xhigh",
          "max"
        ],
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "bedrock",
    "title": {
      "en-US": "AWS Bedrock",
      "zh-CN": "AWS Bedrock"
    },
    "description": {
      "en-US": "Uses the AWS credential chain or an explicitly stored Bedrock bearer token.",
      "zh-CN": "使用 AWS 凭据链或显式保存的 Bedrock Bearer Token。"
    },
    "desktop": true,
    "config": {
      "BEDROCK_AUTH_MODE": {
        "type": "enum",
        "title": {
          "en-US": "Authentication",
          "zh-CN": "认证方式"
        },
        "default": "auto",
        "setting": "AWS_BEDROCK_AUTH_MODE",
        "options": [
          "auto",
          "boto3",
          "bearer"
        ]
      },
      "AWS_BEARER_TOKEN_BEDROCK": {
        "type": "string",
        "title": {
          "en-US": "Bearer token",
          "zh-CN": "Bearer 令牌"
        },
        "secret": true,
        "setting": "AWS_BEDROCK_BEARER_TOKEN",
        "example_active": true
      },
      "AWS_BEDROCK_REGION": {
        "type": "string",
        "title": {
          "en-US": "Region",
          "zh-CN": "区域"
        },
        "default": "us-west-2",
        "example_active": true
      },
      "AWS_BEDROCK_MODEL_ID": {
        "type": "string",
        "title": {
          "en-US": "Model ID",
          "zh-CN": "模型 ID"
        },
        "default": "deepseek.v3-v1:0",
        "example_active": true
      },
      "AWS_BEDROCK_USE_INFERENCE_PROFILE": {
        "type": "boolean",
        "title": {
          "en-US": "Use inference profile",
          "zh-CN": "使用推理配置"
        },
        "default": false,
        "example_active": true
      },
      "AWS_BEDROCK_INFERENCE_PROFILE_ID": {
        "type": "string",
        "title": {
          "en-US": "Inference profile ID",
          "zh-CN": "推理配置 ID"
        },
        "default": "",
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "character_rag",
    "title": {
      "en-US": "Character knowledge (optional RAG)",
      "zh-CN": "角色知识（可选 RAG）"
    },
    "description": {
      "en-US": "Local retrieval shared by all Main conversation providers. Retrieved excerpts may be sent to the selected remote model.",
      "zh-CN": "所有主对话服务共享的本地检索；检索片段可能会发送给所选远程模型。"
    },
    "desktop": true,
    "config": {
      "RAG_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Enable character knowledge",
          "zh-CN": "启用角色知识库"
        },
        "default": false,
        "example_active": true
      },
      "RAG_INDEX_DIR": {
        "type": "path",
        "title": {
          "en-US": "Built index directory",
          "zh-CN": "已构建索引目录"
        },
        "default": ".amadeus/character-rag",
        "example_active": true
      },
      "RAG_TOP_K": {
        "type": "integer",
        "title": {
          "en-US": "Maximum results",
          "zh-CN": "最多检索结果数"
        },
        "default": 3,
        "min": 1,
        "max": 20,
        "step": 1,
        "example_active": true
      },
      "RAG_MAX_DISTANCE": {
        "type": "number",
        "title": {
          "en-US": "Maximum squared L2 distance",
          "zh-CN": "最大 L2 距离平方"
        },
        "default": 0.33,
        "min": 0,
        "max": 4,
        "step": 0.01,
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "chat_sampling",
    "title": {
      "en-US": "Main Chat sampling",
      "zh-CN": "主对话采样"
    },
    "description": {
      "en-US": "Environment configuration for role replies. Planner and control decisions keep their own sampling.",
      "zh-CN": "角色回复的环境变量配置。规划和控制决策保留各自的采样设置。"
    },
    "desktop": false,
    "apply": "backend_restart",
    "config": {
      "COOPERATIVE_CHAT_TEMPERATURE": {
        "type": "number",
        "title": {
          "en-US": "Role reply temperature",
          "zh-CN": "角色回复温度"
        },
        "description": {
          "en-US": "Has no effect on the OpenAI and Anthropic providers, which send no sampling parameters.",
          "zh-CN": "对 OpenAI 和 Anthropic provider 无效，它们不发送采样参数。"
        },
        "default": 0.7,
        "min": 0,
        "max": 2,
        "step": 0.1,
        "example_active": true
      }
    }
  },
  {
    "id": "deepseek",
    "title": {
      "en-US": "DeepSeek",
      "zh-CN": "DeepSeek"
    },
    "description": {
      "en-US": "DeepSeek",
      "zh-CN": "DeepSeek"
    },
    "desktop": true,
    "config": {
      "DEEPSEEK_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true,
        "example_active": true
      },
      "DEEPSEEK_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "Base URL",
          "zh-CN": "基础 URL"
        },
        "default": "https://api.deepseek.com",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true
      },
      "DEEPSEEK_MODEL_NAME": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "description": {
          "en-US": "Independent from the Codex Work Provider model.",
          "zh-CN": "独立于 Codex Work Provider 使用的模型。"
        },
        "default": "deepseek-flash",
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "gemini",
    "title": {
      "en-US": "Gemini",
      "zh-CN": "Gemini"
    },
    "description": {
      "en-US": "Gemini",
      "zh-CN": "Gemini"
    },
    "desktop": true,
    "config": {
      "GEMINI_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true,
        "example_active": true
      },
      "GEMINI_MODEL_NAME": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "gemini-2.5-flash",
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "hybrid_local",
    "title": {
      "en-US": "Hybrid local head",
      "zh-CN": "混合模式本地头部"
    },
    "description": {
      "en-US": "Shared fast first-sentence endpoint. Hybrid pairs it with Bedrock, Hybrid2 with DeepSeek, and Hybrid3 with OpenAI-compatible.",
      "zh-CN": "共享的快速首句端点。Hybrid 搭配 Bedrock，Hybrid2 搭配 DeepSeek，Hybrid3 搭配 OpenAI 兼容服务。"
    },
    "desktop": true,
    "config": {
      "HYBRID_LOCAL_LLM_URL": {
        "type": "url",
        "title": {
          "en-US": "Head endpoint",
          "zh-CN": "首句端点"
        },
        "computed_default": true,
        "example": "http://127.0.0.1:8080/v1",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true
      },
      "HYBRID_LOCAL_LLM_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Head model",
          "zh-CN": "首句模型"
        },
        "computed_default": true,
        "example": "",
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "local",
    "title": {
      "en-US": "Pure-local model",
      "zh-CN": "纯本地模型"
    },
    "description": {
      "en-US": "Choose and configure the local runtime used by the pure-local Main conversation profile.",
      "zh-CN": "选择并配置纯本地主对话配置所使用的本地运行时。"
    },
    "desktop": true,
    "config": {
      "LOCAL_LLM_TYPE": {
        "type": "enum",
        "title": {
          "en-US": "Backend type",
          "zh-CN": "后端类型"
        },
        "default": "llama_server",
        "options": [
          "llama_server",
          "lmstudio",
          "ollama",
          "cli"
        ],
        "example_active": true,
        "runtime_key": "local_llm_type",
        "apply": "host"
      },
      "LOCAL_LLM_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "qwen3-30b-a3b-instruct-2507@q4_k_m",
        "example_active": true,
        "example": ""
      },
      "LOCAL_LLM_LAUNCH_MODE": {
        "type": "enum",
        "title": {
          "en-US": "Server ownership",
          "zh-CN": "服务器管理方式"
        },
        "description": {
          "en-US": "External reuses an existing llama.cpp server; managed starts and stops it with Amadeus.",
          "zh-CN": "外部模式复用已运行的 llama.cpp 服务器；托管模式由 Amadeus 启停。"
        },
        "default": "external",
        "options": [
          {
            "value": "external",
            "label": {
              "en-US": "External server",
              "zh-CN": "外部服务器"
            }
          },
          {
            "value": "managed",
            "label": {
              "en-US": "Managed by Amadeus",
              "zh-CN": "由 Amadeus 管理"
            }
          }
        ],
        "example_active": true,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server"
          ]
        }
      },
      "LOCAL_LLM_URL": {
        "type": "url",
        "title": {
          "en-US": "llama.cpp server URL",
          "zh-CN": "llama.cpp 服务器 URL"
        },
        "default": "http://127.0.0.1:8080/v1",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server"
          ]
        }
      },
      "LOCAL_LLM_CLI_PATH": {
        "type": "path",
        "title": {
          "en-US": "llama-server executable",
          "zh-CN": "llama-server 可执行文件"
        },
        "default": "",
        "example_active": true,
        "example": "C:\\path\\to\\llama-server.exe",
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server",
            "cli"
          ]
        }
      },
      "LOCAL_LLM_CLI_MODEL_PATH": {
        "type": "path",
        "title": {
          "en-US": "GGUF model file",
          "zh-CN": "GGUF 模型文件"
        },
        "default": "",
        "setting": "LOCAL_LLM_MODEL_PATH",
        "example_active": true,
        "example": "C:\\path\\to\\model.gguf",
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server",
            "cli"
          ]
        }
      },
      "LOCAL_LLM_CLI_CONTEXT": {
        "type": "string",
        "title": {
          "en-US": "Context size",
          "zh-CN": "上下文长度"
        },
        "default": "4096",
        "setting": "_LLM_CONTEXT",
        "control": "number",
        "min": 1,
        "step": 1,
        "example_active": false,
        "example": "16384",
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server"
          ]
        }
      },
      "LOCAL_LLM_CLI_THREADS": {
        "type": "string",
        "title": {
          "en-US": "CPU threads",
          "zh-CN": "CPU 线程数"
        },
        "default": "4",
        "setting": "_LLM_THREADS",
        "control": "number",
        "min": 1,
        "step": 1,
        "example_active": false,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server"
          ]
        }
      },
      "LOCAL_LLM_CLI_NGL": {
        "type": "string",
        "title": {
          "en-US": "GPU layers",
          "zh-CN": "GPU 层数"
        },
        "default": "99",
        "setting": "_LLM_NGL",
        "control": "number",
        "min": 0,
        "step": 1,
        "example_active": false,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server"
          ]
        }
      },
      "LOCAL_LLM_CUDA_VISIBLE_DEVICES": {
        "type": "string",
        "title": {
          "en-US": "Visible GPU IDs",
          "zh-CN": "可见 GPU 编号"
        },
        "description": {
          "en-US": "Optional nvidia-smi indices, for example 1. Leave blank for automatic visibility.",
          "zh-CN": "可选的 nvidia-smi 编号，例如 1。留空以自动选择可见设备。"
        },
        "default": "",
        "example_active": false,
        "example": "1",
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "llama_server"
          ]
        }
      },
      "LOCAL_LLM_LM_STUDIO_URL": {
        "type": "url",
        "title": {
          "en-US": "LM Studio URL",
          "zh-CN": "LM Studio 地址"
        },
        "default": "http://127.0.0.1:1234",
        "aliases": [
          "LM_STUDIO_URL"
        ],
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "lmstudio"
          ]
        }
      },
      "LOCAL_LLM_OLLAMA_URL": {
        "type": "url",
        "title": {
          "en-US": "Ollama URL",
          "zh-CN": "Ollama 地址"
        },
        "default": "http://127.0.0.1:11434",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "ollama"
          ]
        }
      },
      "LOCAL_LLM_OLLAMA_THINK": {
        "type": "enum",
        "title": {
          "en-US": "Ollama thinking",
          "zh-CN": "Ollama 思考模式"
        },
        "description": {
          "en-US": "Sent as think on Ollama chat requests. model_default leaves it to the model; thinking models such as Qwen3 think by default, which delays spoken replies.",
          "zh-CN": "作为 think 随 Ollama 对话请求发送。model_default 由模型决定；Qwen3 等思考模型默认会思考，会延迟语音回复。"
        },
        "default": "model_default",
        "options": [
          "model_default",
          "on",
          "off"
        ],
        "example_active": false,
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "ollama"
          ]
        }
      },
      "LOCAL_LLM_OLLAMA_CONTEXT": {
        "type": "string",
        "title": {
          "en-US": "Ollama context size",
          "zh-CN": "Ollama 上下文长度"
        },
        "description": {
          "en-US": "Enter a positive integer for options.num_ctx or leave blank to use Ollama's default.",
          "zh-CN": "填入正整数作为 options.num_ctx 发送，留空则使用 Ollama 的默认上下文长度。"
        },
        "default": "",
        "trim": true,
        "allow_empty": true,
        "control": "number",
        "min": 1,
        "step": 1,
        "example_active": false,
        "example": "16384",
        "visible_when": {
          "LOCAL_LLM_TYPE": [
            "ollama"
          ]
        }
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "openai",
    "title": {
      "en-US": "OpenAI-compatible",
      "zh-CN": "OpenAI 兼容"
    },
    "description": {
      "en-US": "Supports OpenAI and compatible endpoints through a configurable base URL.",
      "zh-CN": "通过可配置的基础 URL 支持 OpenAI 及兼容端点。"
    },
    "desktop": true,
    "config": {
      "OPENAI_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true,
        "example_active": true
      },
      "OPENAI_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "Base URL",
          "zh-CN": "基础 URL"
        },
        "default": "https://api.openai.com/v1",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true
      },
      "OPENAI_MODEL_NAME": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "gpt-5.4-mini",
        "example_active": true
      },
      "OPENAI_REASONING_EFFORT": {
        "type": "enum",
        "title": {
          "en-US": "Reasoning effort",
          "zh-CN": "推理强度"
        },
        "description": {
          "en-US": "Sets reasoning_effort for OpenAI chat, planning and control requests that share this client. Explicit role profiles keep their own settings. Choose omit if your endpoint rejects this parameter.",
          "zh-CN": "影响共用 OpenAI 客户端的主对话、任务规划和控制请求。独立角色配置保留各自的推理设置。若端点不支持 reasoning_effort，请选择 omit。"
        },
        "default": "low",
        "options": [
          "none",
          "minimal",
          "low",
          "medium",
          "high",
          "xhigh",
          "omit"
        ],
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "profile",
    "title": {
      "en-US": "Desktop default",
      "zh-CN": "桌面默认"
    },
    "description": {
      "en-US": "The model profile selected when the desktop backend starts.",
      "zh-CN": "桌面后端启动时选定的模型配置。"
    },
    "desktop": true,
    "apply": "host",
    "config": {
      "LLM_PROVIDER": {
        "type": "enum",
        "title": {
          "en-US": "Default model profile",
          "zh-CN": "默认模型配置"
        },
        "default": "deepseek",
        "runtime_key": "llm_provider",
        "options": [
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          },
          {
            "value": "anthropic",
            "label": {
              "en-US": "Anthropic (Claude)",
              "zh-CN": "Anthropic (Claude)"
            }
          },
          {
            "value": "gemini",
            "label": {
              "en-US": "Gemini",
              "zh-CN": "Gemini"
            }
          },
          {
            "value": "bedrock",
            "label": {
              "en-US": "AWS Bedrock",
              "zh-CN": "AWS Bedrock"
            }
          },
          {
            "value": "local",
            "label": {
              "en-US": "Pure-local model",
              "zh-CN": "纯本地模型"
            }
          },
          {
            "value": "hybrid",
            "label": {
              "en-US": "Hybrid · Local + Bedrock",
              "zh-CN": "混合 · 本地 + Bedrock"
            }
          },
          {
            "value": "hybrid2",
            "label": {
              "en-US": "Hybrid · Local + DeepSeek",
              "zh-CN": "混合 · 本地 + DeepSeek"
            }
          },
          {
            "value": "hybrid3",
            "label": {
              "en-US": "Hybrid · Local + OpenAI",
              "zh-CN": "混合 · 本地 + OpenAI"
            }
          }
        ],
        "example_active": true
      }
    }
  },
  {
    "id": "subtitle_translation",
    "title": {
      "en-US": "Subtitle translation",
      "zh-CN": "字幕翻译"
    },
    "description": {
      "en-US": "Translation settings for Chat and Wallpaper subtitles.",
      "zh-CN": "聊天和壁纸字幕的翻译设置。"
    },
    "desktop": false,
    "apply": "backend_restart",
    "config": {
      "AMADEUS_SUBTITLE_TRANSLATE_REASONING_EFFORT": {
        "type": "string",
        "title": {
          "en-US": "Subtitle reasoning effort",
          "zh-CN": "字幕翻译推理强度"
        },
        "description": {
          "en-US": "Uses the choices from OPENAI_REASONING_EFFORT independently of Main Chat. Blank or unsupported values omit the parameter.",
          "zh-CN": "可选值与 OPENAI_REASONING_EFFORT 相同，独立于主对话设置。留空或填入无效值时省略该参数。"
        },
        "default": "omit"
      }
    }
  },
  {
    "id": "codex",
    "title": {
      "en-US": "Codex",
      "zh-CN": "Codex"
    },
    "description": {
      "en-US": "Coding Work Provider. Exactly one App Server or Direct transport owns this Provider id.",
      "zh-CN": "编码工作服务提供方；App Server 与 Direct 传输中只能有一个持有此 Provider 标识。"
    },
    "desktop": true,
    "config": {
      "CODEX_PROVIDER_TRANSPORT": {
        "type": "enum",
        "title": {
          "en-US": "Transport",
          "zh-CN": "传输方式"
        },
        "default": "app_server",
        "scope": "virtual",
        "options": [
          {
            "value": "app_server",
            "label": {
              "en-US": "App Server",
              "zh-CN": "App Server"
            }
          },
          {
            "value": "direct",
            "label": {
              "en-US": "Direct CLI",
              "zh-CN": "直接 CLI"
            }
          },
          {
            "value": "disabled",
            "label": {
              "en-US": "Disabled",
              "zh-CN": "已关闭"
            }
          }
        ]
      },
      "CODEX_APP_SERVER_CODEX_BIN": {
        "type": "path",
        "title": {
          "en-US": "App Server executable",
          "zh-CN": "App Server 可执行文件"
        },
        "default": "",
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ]
        },
        "example_active": true
      },
      "CODEX_APP_SERVER_AUTH_MODE": {
        "type": "enum",
        "title": {
          "en-US": "App Server authentication",
          "zh-CN": "App Server 认证来源"
        },
        "description": {
          "en-US": "Run `codex login` once for subscription use. Model API reuses a connection from Models.",
          "zh-CN": "若要使用订阅额度，请先运行一次 `codex login`；模型 API 模式复用 Models 页面中的连接。"
        },
        "default": "model_api",
        "options": [
          {
            "value": "chatgpt",
            "label": {
              "en-US": "ChatGPT subscription",
              "zh-CN": "ChatGPT 订阅"
            }
          },
          {
            "value": "model_api",
            "label": {
              "en-US": "Model API connection",
              "zh-CN": "模型 API 连接"
            }
          }
        ],
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ]
        }
      },
      "CODEX_APP_SERVER_MODEL_PROVIDER": {
        "type": "enum",
        "title": {
          "en-US": "Model API connection",
          "zh-CN": "模型 API 连接"
        },
        "description": {
          "en-US": "Reuses the API key and endpoint configured in Models.",
          "zh-CN": "复用 Models 页面中配置的 API key 与端点。"
        },
        "default": "deepseek",
        "options": [
          "deepseek",
          "openai"
        ],
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ],
          "CODEX_APP_SERVER_AUTH_MODE": [
            "model_api"
          ]
        },
        "example_active": true
      },
      "CODEX_APP_SERVER_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "description": {
          "en-US": "Defaults to the model from the selected Models connection.",
          "zh-CN": "默认继承所选 Models 连接中的模型。"
        },
        "computed_default": true,
        "example": "deepseek-flash",
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ],
          "CODEX_APP_SERVER_AUTH_MODE": [
            "model_api"
          ]
        },
        "example_active": true
      },
      "CODEX_APP_SERVER_REASONING_EFFORT": {
        "type": "enum",
        "title": {
          "en-US": "Reasoning effort",
          "zh-CN": "推理强度"
        },
        "default": "max",
        "options": [
          "none",
          "minimal",
          "low",
          "medium",
          "high",
          "xhigh",
          "max"
        ],
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ]
        },
        "example_active": true
      },
      "CODEX_APP_SERVER_SERVICE_TIER": {
        "type": "enum",
        "title": {
          "en-US": "Service tier",
          "zh-CN": "服务层级"
        },
        "default": "",
        "options": [
          "",
          "auto",
          "default",
          "flex",
          "priority",
          "fast",
          "ultrafast"
        ],
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ]
        },
        "example_active": true
      },
      "DIRECT_CODEX_CLI_PATH": {
        "type": "path",
        "title": {
          "en-US": "Direct CLI executable",
          "zh-CN": "直接 CLI 可执行文件"
        },
        "description": {
          "en-US": "Direct CLI uses the existing local `codex login` session.",
          "zh-CN": "Direct CLI 使用本机已有的 `codex login` 会话。"
        },
        "default": "codex",
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "direct"
          ]
        },
        "example_active": true
      },
      "CODEX_APP_SERVER_CHATGPT_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Subscription model override",
          "zh-CN": "订阅模型覆盖"
        },
        "description": {
          "en-US": "Optional. Leave blank to use the model selected by the signed-in Codex client.",
          "zh-CN": "可选。留空则使用已登录 Codex 客户端选择的模型。"
        },
        "default": "",
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ],
          "CODEX_APP_SERVER_AUTH_MODE": [
            "chatgpt"
          ]
        }
      },
      "CODEX_APP_SERVER_PROVIDER_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "Provider base URL override",
          "zh-CN": "Provider 基础 URL 覆盖"
        },
        "description": {
          "en-US": "Optional endpoint override; blank inherits the selected model connection.",
          "zh-CN": "可选的端点覆盖；留空继承所选模型连接。"
        },
        "computed_default": true,
        "example": "https://api.deepseek.com",
        "schemes": [
          "http",
          "https"
        ],
        "visible_when": {
          "CODEX_PROVIDER_TRANSPORT": [
            "app_server"
          ],
          "CODEX_APP_SERVER_AUTH_MODE": [
            "model_api"
          ]
        },
        "example_active": true
      }
    },
    "section": "providers",
    "order": 11,
    "apply": "backend_restart"
  },
  {
    "id": "openclaw",
    "title": {
      "en-US": "OpenClaw",
      "zh-CN": "OpenClaw"
    },
    "description": {
      "en-US": "Optional Gateway provider. Assign a role above or select it explicitly for a task; existing sessions remain supported.",
      "zh-CN": "可选的 Gateway 提供商。可在上方分配角色或在任务中明确选择；继续支持现有会话。"
    },
    "desktop": true,
    "config": {
      "OPENCLAW_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "Gateway URL",
          "zh-CN": "网关 URL"
        },
        "default": "http://127.0.0.1:18789",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": true
      },
      "OPENCLAW_GATEWAY_TOKEN": {
        "type": "string",
        "title": {
          "en-US": "Gateway token",
          "zh-CN": "网关令牌"
        },
        "secret": true,
        "setting": "OPENCLAW_TOKEN",
        "example_active": false
      },
      "OPENCLAW_PROJECT_DIR": {
        "type": "path",
        "title": {
          "en-US": "OpenClaw project directory",
          "zh-CN": "OpenClaw 项目目录"
        },
        "default": "",
        "example_active": false,
        "example": "C:\\path\\to\\openclaw"
      }
    },
    "section": "providers",
    "order": 10,
    "apply": "backend_restart"
  },
  {
    "id": "pi",
    "title": {
      "en-US": "Pi",
      "zh-CN": "Pi"
    },
    "description": {
      "en-US": "Default daily agent over native RPC. Desktop setup installs its pinned runtime; known model providers reuse credentials configured in Models.",
      "zh-CN": "通过原生 RPC 运行的默认日常 Agent。桌面安装会包含其固定版本运行时；已知模型提供方复用“模型”中配置的凭据。"
    },
    "desktop": true,
    "config": {
      "PI_PROVIDER_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Enable Pi",
          "zh-CN": "启用 Pi"
        },
        "default": true,
        "example_active": true
      },
      "PI_NODE_PATH": {
        "type": "path",
        "title": {
          "en-US": "Node executable",
          "zh-CN": "Node 可执行文件"
        },
        "default": "node",
        "example_active": true
      },
      "PI_AGENT_DIR": {
        "type": "path",
        "title": {
          "en-US": "Pi configuration and sessions",
          "zh-CN": "Pi 配置与会话"
        },
        "default": "runtime/pi",
        "example_active": true
      },
      "PI_MODEL_PROVIDER": {
        "type": "string",
        "title": {
          "en-US": "Pi model provider",
          "zh-CN": "Pi 模型提供商"
        },
        "description": {
          "en-US": "DeepSeek, OpenAI, and Google reuse the corresponding API key saved under Models; custom providers may use native Pi authentication.",
          "zh-CN": "DeepSeek、OpenAI 和 Google 复用“模型”中保存的对应 API 密钥；自定义提供商可使用 Pi 原生认证。"
        },
        "default": "deepseek",
        "example_active": true
      },
      "PI_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Pi model",
          "zh-CN": "Pi 模型"
        },
        "computed_default": true,
        "example": "deepseek-flash",
        "example_active": true
      }
    },
    "section": "providers",
    "order": 9,
    "apply": "backend_restart"
  },
  {
    "id": "work_permissions",
    "title": {
      "en-US": "Work and Chat approval",
      "zh-CN": "Work 与聊天审批"
    },
    "description": {
      "en-US": "Choose whether Amadeus asks for execution approval in Work and Cooperative chats. Permission limits and external tool gates still apply.",
      "zh-CN": "选择 Amadeus 是否在 Work 与协作聊天中请求执行审批；权限限制和外部工具自身门禁仍然有效。"
    },
    "desktop": true,
    "section": "routing",
    "order": 9,
    "apply": "host",
    "config": {
      "WORK_PERMISSION_AUTO_APPROVE": {
        "type": "boolean",
        "title": {
          "en-US": "Automatically approve Work and Chat requests",
          "zh-CN": "自动批准 Work 与聊天请求"
        },
        "description": {
          "en-US": "Automatically approve permitted requests in all Work and Cooperative chats, including MCP and shell. Deny policies and read-only limits still apply. Saved across restarts until you turn it off; approvals remain recorded.",
          "zh-CN": "自动批准所有 Work 与协作聊天中可授权的请求，包括 MCP 和 Shell。拒绝策略与只读限制仍然有效。跨重启保存，直到手动关闭；审批仍会留痕。"
        },
        "default": false,
        "runtime_key": "work_permission_auto_approve"
      }
    }
  },
  {
    "id": "work_routing",
    "title": {
      "en-US": "Work role assignments",
      "zh-CN": "Work 角色分工"
    },
    "description": {
      "en-US": "Assign coding and everyday execution independently. Routing follows these roles after backend restart; existing Work keeps its owner. Registration and connections are configured below.",
      "zh-CN": "分别指定编码与日常执行角色。重启后端后按此分工路由；现有任务保留原归属。注册和连接设置在下方配置。"
    },
    "desktop": true,
    "config": {
      "WORK_CODING_PROVIDER": {
        "type": "string",
        "title": {
          "en-US": "Coding",
          "zh-CN": "编码"
        },
        "default": "codex",
        "control": "select",
        "example_active": true,
        "identifier": true
      },
      "WORK_EXECUTION_PROVIDER": {
        "type": "string",
        "title": {
          "en-US": "Everyday execution",
          "zh-CN": "日常执行"
        },
        "default": "pi",
        "aliases": [
          "COOPERATIVE_CHAT_PROVIDER",
          "PROVIDER_DELEGATE_DEFAULT_PROVIDER"
        ],
        "control": "select",
        "example_active": true,
        "identifier": true
      }
    },
    "section": "routing",
    "order": 8,
    "apply": "backend_restart"
  },
  {
    "id": "auip_action",
    "title": {
      "en-US": "AUIP action decision",
      "zh-CN": "AUIP 动作决策"
    },
    "description": {
      "en-US": "Decision-quality model used by the B2 application action path.",
      "zh-CN": "B2 应用操作流程使用的决策模型。"
    },
    "desktop": true,
    "config": {
      "AUIP_ACTION_PROVIDER": {
        "type": "string",
        "title": {
          "en-US": "Provider override",
          "zh-CN": "服务提供方覆盖"
        },
        "default": "",
        "control": "select",
        "options": [
          {
            "value": "",
            "label": {
              "en-US": "Inherit",
              "zh-CN": "继承默认值"
            }
          },
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ],
        "example_active": true
      },
      "AUIP_ACTION_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "default": "",
        "example_active": true
      },
      "AUIP_ACTION_REASONING_EFFORT": {
        "type": "enum",
        "title": {
          "en-US": "Reasoning effort",
          "zh-CN": "推理强度"
        },
        "default": "none",
        "options": [
          "none",
          "minimal",
          "low",
          "medium",
          "high",
          {
            "value": "xhigh",
            "label": {
              "en-US": "xhigh",
              "zh-CN": "xhigh"
            },
            "hidden": true
          },
          "max",
          {
            "value": "ultra",
            "label": {
              "en-US": "ultra",
              "zh-CN": "ultra"
            },
            "hidden": true
          }
        ],
        "example_active": true
      },
      "AUIP_ACTION_SERVICE_TIER": {
        "type": "enum",
        "title": {
          "en-US": "Service tier",
          "zh-CN": "服务层级"
        },
        "default": "auto",
        "options": [
          "auto",
          "default",
          "fast",
          "priority"
        ],
        "example_active": true
      }
    },
    "section": "roles",
    "order": 4,
    "apply": "backend_restart"
  },
  {
    "id": "auip_narration",
    "title": {
      "en-US": "AUIP narration",
      "zh-CN": "AUIP 叙述"
    },
    "description": {
      "en-US": "Narrates verified application outcomes; empty overrides inherit Work observer and then Main conversation.",
      "zh-CN": "播报已验证的应用操作结果；覆盖值留空时依次继承 Work 观察者和主对话模型。"
    },
    "desktop": true,
    "config": {
      "AUIP_NARRATION_PROVIDER": {
        "type": "string",
        "title": {
          "en-US": "Provider override",
          "zh-CN": "服务提供方覆盖"
        },
        "default": "",
        "control": "select",
        "options": [
          {
            "value": "",
            "label": {
              "en-US": "Inherit",
              "zh-CN": "继承默认值"
            }
          },
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ],
        "example_active": true
      },
      "AUIP_NARRATION_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "default": "",
        "example_active": true
      }
    },
    "section": "roles",
    "order": 5,
    "apply": "backend_restart"
  },
  {
    "id": "browser_branch_planner",
    "title": {
      "en-US": "Browser branch planner",
      "zh-CN": "浏览器分支规划器"
    },
    "description": {
      "en-US": "Chooses bounded browser branches; empty overrides inherit a supported main provider.",
      "zh-CN": "选择范围明确的浏览器分支；覆盖值留空时继承受支持的主模型提供商。"
    },
    "desktop": true,
    "config": {
      "BROWSER_BRANCH_PROVIDER": {
        "type": "enum",
        "title": {
          "en-US": "Provider override",
          "zh-CN": "服务提供方覆盖"
        },
        "default": "",
        "scope": "session",
        "options": [
          {
            "value": "",
            "label": {
              "en-US": "Inherit",
              "zh-CN": "继承默认值"
            }
          },
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ]
      },
      "BROWSER_BRANCH_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "description": {
          "en-US": "Leave blank to use the selected provider connection model.",
          "zh-CN": "留空以使用所选提供商连接的模型。"
        },
        "default": "",
        "scope": "session"
      }
    },
    "section": "roles",
    "order": 3,
    "apply": "backend_restart"
  },
  {
    "id": "vn_companion",
    "title": {
      "en-US": "VN companion",
      "zh-CN": "VN 伴侣"
    },
    "description": {
      "en-US": "Dedicated VN reasoning and reaction role. DeepSeek is the recommended default; OpenAI-compatible is also supported.",
      "zh-CN": "独立的 VN 推理与反应职责。DeepSeek 是推荐默认值，也支持 OpenAI 兼容服务。"
    },
    "desktop": true,
    "config": {
      "VN_LLM_PROVIDER": {
        "type": "enum",
        "title": {
          "en-US": "Model connection",
          "zh-CN": "模型连接"
        },
        "default": "deepseek",
        "scope": "session",
        "options": [
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek · Recommended",
              "zh-CN": "DeepSeek · 推荐"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ]
      },
      "VN_LLM_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "description": {
          "en-US": "Optional. Leave blank to use the model from the selected connection.",
          "zh-CN": "可选。留空则使用所选连接配置的模型。"
        },
        "default": "",
        "scope": "session"
      }
    },
    "section": "roles",
    "order": 0,
    "apply": "backend_restart"
  },
  {
    "id": "vn_speech_translation",
    "title": {
      "en-US": "VN speech translation",
      "zh-CN": "VN 语音翻译"
    },
    "description": {
      "en-US": "Translates Chinese companion reactions into Japanese before speech synthesis.",
      "zh-CN": "在语音合成前将中文伴侣回应翻译为日语。"
    },
    "desktop": true,
    "config": {
      "VN_TTS_TRANSLATE_PROVIDER": {
        "type": "enum",
        "title": {
          "en-US": "Model connection",
          "zh-CN": "模型连接"
        },
        "default": "",
        "scope": "session",
        "options": [
          {
            "value": "",
            "label": {
              "en-US": "Recommended default · DeepSeek",
              "zh-CN": "推荐默认 · DeepSeek"
            }
          },
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ]
      },
      "VN_TTS_TRANSLATE_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "description": {
          "en-US": "Leave blank to use the model from the selected connection.",
          "zh-CN": "留空以使用所选连接的模型。"
        },
        "default": "",
        "scope": "session"
      }
    },
    "section": "roles",
    "order": 7,
    "apply": "backend_restart"
  },
  {
    "id": "vn_subtitle_translation",
    "title": {
      "en-US": "VN subtitle translation",
      "zh-CN": "VN 字幕翻译"
    },
    "description": {
      "en-US": "Translates Japanese game dialogue into Simplified Chinese for display.",
      "zh-CN": "将日语游戏对话翻译为简体中文用于显示。"
    },
    "desktop": true,
    "config": {
      "VN_SUBTITLE_TRANSLATE_PROVIDER": {
        "type": "enum",
        "title": {
          "en-US": "Model connection",
          "zh-CN": "模型连接"
        },
        "default": "",
        "scope": "session",
        "options": [
          {
            "value": "",
            "label": {
              "en-US": "Recommended default · DeepSeek",
              "zh-CN": "推荐默认 · DeepSeek"
            }
          },
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ]
      },
      "VN_SUBTITLE_TRANSLATE_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "description": {
          "en-US": "Leave blank to use the model from the selected connection.",
          "zh-CN": "留空以使用所选连接的模型。"
        },
        "default": "",
        "scope": "session"
      }
    },
    "section": "roles",
    "order": 6,
    "apply": "backend_restart"
  },
  {
    "id": "work_observer",
    "title": {
      "en-US": "Work observer",
      "zh-CN": "工作观察器"
    },
    "description": {
      "en-US": "Summarizes Provider progress; empty overrides inherit the main conversation model.",
      "zh-CN": "汇总 Provider 进度；覆盖值留空时继承主对话模型。"
    },
    "desktop": true,
    "config": {
      "WORK_OBSERVER_PROVIDER": {
        "type": "string",
        "title": {
          "en-US": "Provider override",
          "zh-CN": "服务提供方覆盖"
        },
        "default": "",
        "control": "select",
        "options": [
          {
            "value": "",
            "label": {
              "en-US": "Inherit",
              "zh-CN": "继承默认值"
            }
          },
          {
            "value": "deepseek",
            "label": {
              "en-US": "DeepSeek",
              "zh-CN": "DeepSeek"
            }
          },
          {
            "value": "openai",
            "label": {
              "en-US": "OpenAI-compatible",
              "zh-CN": "OpenAI 兼容"
            }
          }
        ],
        "example_active": true
      },
      "WORK_OBSERVER_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "description": {
          "en-US": "Leave blank to use the selected provider connection model.",
          "zh-CN": "留空以使用所选提供商连接的模型。"
        },
        "default": "",
        "example_active": true
      }
    },
    "section": "roles",
    "order": 2,
    "apply": "backend_restart"
  },
  {
    "id": "work_planner",
    "title": {
      "en-US": "Work planner / router",
      "zh-CN": "工作规划与路由"
    },
    "description": {
      "en-US": "Plans and routes cooperative Work; an empty model inherits the main conversation model.",
      "zh-CN": "规划并路由协作任务；模型留空时继承主对话模型。"
    },
    "desktop": true,
    "config": {
      "COOPERATIVE_WORK_PLANNER_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model override",
          "zh-CN": "模型覆盖"
        },
        "description": {
          "en-US": "Leave blank to inherit the main conversation model.",
          "zh-CN": "留空以继承主对话模型。"
        },
        "default": "",
        "example_active": true
      }
    },
    "section": "roles",
    "order": 1,
    "apply": "backend_restart"
  },
  {
    "id": "tts_fish_audio",
    "title": {
      "en-US": "Fish Audio speech API",
      "zh-CN": "Fish Audio 语音 API"
    },
    "description": {
      "en-US": "WebSocket streaming speech with a hosted voice. Voice reference ID selects the voice; model selects the inference engine.",
      "zh-CN": "通过 WebSocket 流式生成语音；声音 ID 用于选择声音，模型用于选择推理引擎。"
    },
    "desktop": true,
    "config": {
      "FISH_TTS_WS_URL": {
        "type": "url",
        "title": {
          "en-US": "WebSocket URL",
          "zh-CN": "WebSocket 地址"
        },
        "default": "wss://api.fish.audio/v1/tts/live",
        "schemes": [
          "ws",
          "wss"
        ]
      },
      "FISH_TTS_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true
      },
      "FISH_TTS_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Inference model",
          "zh-CN": "推理模型"
        },
        "default": "s2.1-pro-free"
      },
      "FISH_TTS_REFERENCE_ID": {
        "type": "string",
        "title": {
          "en-US": "Voice reference ID",
          "zh-CN": "声音 ID"
        },
        "default": "b450b19370434173b121446057622e9b"
      },
      "FISH_TTS_LATENCY": {
        "type": "enum",
        "title": {
          "en-US": "Latency mode",
          "zh-CN": "延迟模式"
        },
        "default": "balanced",
        "options": [
          "normal",
          "balanced",
          "low"
        ]
      }
    },
    "section": "remote",
    "voice_backend": {
      "id": "fish_audio",
      "label": {
        "en-US": "Fish Audio",
        "zh-CN": "Fish Audio"
      },
      "deployment": "remote",
      "factory": "tts.backends.fish_audio:FishAudioTTSBackend",
      "probe": "tts.backends.fish_audio:probe",
      "summary": "WebSocket text/audio streaming with a hosted voice reference.",
      "order": 3,
      "streaming": true,
      "reference_conditioning": false
    },
    "apply": "backend_restart",
    "order": 1
  },
  {
    "id": "tts_embedded_v3",
    "title": {
      "en-US": "Embedded GPT-SoVITS model",
      "zh-CN": "内置 GPT-SoVITS 模型"
    },
    "description": {
      "en-US": "Checkpoint pair for the Amadeus low-latency runtime. The SoVITS checkpoint header selects the v1, v2, v2Pro, v2ProPlus, or v3 decoder.",
      "zh-CN": "Amadeus 低延迟运行时使用的成对权重。SoVITS 权重文件头决定使用 v1、v2、v2Pro、v2ProPlus 或 v3 解码器。"
    },
    "desktop": true,
    "config": {
      "TTS_VOICE_PROFILE": {
        "type": "enum",
        "title": {
          "en-US": "Voice checkpoint profile",
          "zh-CN": "声音权重预设"
        },
        "options": [
          {
            "value": "kurisu_v3",
            "label": {
              "en-US": "Kurisu v3",
              "zh-CN": "红莉栖 v3"
            }
          },
          {
            "value": "kurisu_v2pro",
            "label": {
              "en-US": "Kurisu v2Pro · experimental",
              "zh-CN": "红莉栖 v2Pro · 实验性"
            }
          },
          {
            "value": "custom",
            "label": {
              "en-US": "Custom checkpoint pair",
              "zh-CN": "自定义权重组合"
            }
          }
        ],
        "description": {
          "en-US": "Named profiles select compatible GPT and SoVITS paths together. Restart the voice runtime after changing this setting.",
          "zh-CN": "命名预设会同时选择兼容的 GPT 与 SoVITS 路径；更改后需要重启语音运行时。"
        },
        "example": "kurisu_v3",
        "example_active": true,
        "default": "custom"
      },
      "TTS_DEVICE": {
        "type": "string",
        "title": {
          "en-US": "Inference device",
          "zh-CN": "推理设备"
        },
        "description": {
          "en-US": "auto/cuda, cuda:N, mps, or cpu.",
          "zh-CN": "auto/cuda、cuda:N、mps 或 cpu。"
        },
        "example": "auto",
        "example_active": true,
        "default": ""
      },
      "TTS_GPT_MODEL_PATH": {
        "type": "path",
        "title": {
          "en-US": "Custom GPT semantic checkpoint",
          "zh-CN": "自定义 GPT 语义权重"
        },
        "description": {
          "en-US": "Used only with the Custom checkpoint pair profile.",
          "zh-CN": "仅在选择“自定义权重组合”预设时使用。"
        },
        "example_active": true,
        "default": ""
      },
      "TTS_SOVITS_MODEL_PATH": {
        "type": "path",
        "title": {
          "en-US": "Custom SoVITS acoustic checkpoint",
          "zh-CN": "自定义 SoVITS 声学权重"
        },
        "description": {
          "en-US": "Used only with the Custom checkpoint pair profile.",
          "zh-CN": "仅在选择“自定义权重组合”预设时使用。"
        },
        "example_active": true,
        "default": ""
      }
    },
    "section": "output",
    "voice_backend": {
      "id": "gpt_sovits",
      "label": {
        "en-US": "GPT-SoVITS · Amadeus",
        "zh-CN": "GPT-SoVITS · Amadeus"
      },
      "deployment": "embedded",
      "factory": "tts.backends.gpt_sovits:GPTSoVITSBackend",
      "probe": "tts.backends.gpt_sovits:probe",
      "summary": "Amadeus low-latency runtime for v1, v2, v2Pro, v2ProPlus, and v3 checkpoints.",
      "order": 0,
      "streaming": true,
      "reference_conditioning": true
    },
    "apply": "backend_restart",
    "order": 0,
    "ui_description": {
      "en-US": "Choose a compatible voice profile or provide a custom GPT/SoVITS checkpoint pair.",
      "zh-CN": "选择兼容的声音预设，或提供自定义 GPT/SoVITS 权重组合。"
    }
  },
  {
    "id": "tts_mimo",
    "title": {
      "en-US": "MiMo speech API (Xiaomi)",
      "zh-CN": "MiMo 语音 API（小米）"
    },
    "description": {
      "en-US": "MiMo chat-completions synthesis with PCM16 SSE streaming.",
      "zh-CN": "使用 PCM16 SSE 流的 MiMo chat-completions 语音合成。"
    },
    "desktop": true,
    "config": {
      "MIMO_TTS_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "API base URL",
          "zh-CN": "API 基础地址"
        },
        "schemes": [
          "http",
          "https"
        ],
        "default": "https://api.xiaomimimo.com/v1"
      },
      "MIMO_TTS_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true
      },
      "MIMO_TTS_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "mimo-v2.5-tts"
      },
      "MIMO_TTS_VOICE": {
        "type": "string",
        "title": {
          "en-US": "Voice",
          "zh-CN": "语音"
        },
        "default": "冰糖"
      }
    },
    "section": "remote",
    "voice_backend": {
      "id": "mimo",
      "label": {
        "en-US": "MiMo TTS (Xiaomi)",
        "zh-CN": "MiMo 语音合成（小米）"
      },
      "deployment": "remote",
      "factory": "tts.backends.mimo:MiMoTTSBackend",
      "probe": "tts.backends.mimo:probe",
      "summary": "MiMo chat-completions speech synthesis; PCM16 SSE streaming on mimo-v2.5-tts.",
      "order": 2,
      "streaming": true,
      "reference_conditioning": false
    },
    "apply": "backend_restart",
    "order": 3
  },
  {
    "id": "tts_remote",
    "title": {
      "en-US": "Remote speech API",
      "zh-CN": "远程语音合成 API"
    },
    "description": {
      "en-US": "OpenAI-compatible speech synthesis with buffered WAV or explicit SSE streaming.",
      "zh-CN": "兼容 OpenAI 的语音合成，支持缓冲 WAV 或显式 SSE 流式传输。"
    },
    "desktop": true,
    "config": {
      "TTS_API_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "API base URL",
          "zh-CN": "API 基础地址"
        },
        "schemes": [
          "http",
          "https"
        ],
        "default": "https://api.openai.com/v1"
      },
      "TTS_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true
      },
      "TTS_API_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "gpt-4o-mini-tts"
      },
      "TTS_API_VOICE": {
        "type": "string",
        "title": {
          "en-US": "Voice",
          "zh-CN": "语音"
        },
        "default": "alloy"
      },
      "TTS_API_STREAM_PROTOCOL": {
        "type": "enum",
        "title": {
          "en-US": "Response mode",
          "zh-CN": "响应模式"
        },
        "options": [
          {
            "value": "buffered",
            "label": {
              "en-US": "Buffered WAV · compatible",
              "zh-CN": "缓冲 WAV · 兼容模式"
            }
          },
          {
            "value": "openai_sse",
            "label": {
              "en-US": "OpenAI SSE · streaming PCM",
              "zh-CN": "OpenAI SSE · 流式 PCM"
            }
          }
        ],
        "description": {
          "en-US": "Use OpenAI SSE only when the endpoint implements speech.audio.delta events.",
          "zh-CN": "仅在端点支持 speech.audio.delta 事件时使用 OpenAI SSE。"
        },
        "default": "buffered",
        "example": "openai_sse",
        "ui_description": null
      }
    },
    "section": "remote",
    "voice_backend": {
      "id": "openai_compatible",
      "label": {
        "en-US": "OpenAI-compatible API",
        "zh-CN": "OpenAI 兼容 API"
      },
      "deployment": "remote",
      "factory": "tts.backends.openai_compatible:OpenAICompatibleTTSBackend",
      "probe": "tts.backends.openai_compatible:probe",
      "summary": "Buffered WAV compatibility or explicit OpenAI SSE first-packet playback.",
      "order": 1,
      "streaming": "tts.backends.openai_compatible:streaming_enabled",
      "reference_conditioning": false
    },
    "apply": "backend_restart",
    "order": 2
  },
  {
    "id": "tts_runtime",
    "title": {
      "en-US": "Speech runtime",
      "zh-CN": "语音运行时"
    },
    "description": {
      "en-US": "Synthesis mode and output language use the existing live TTS conversion.",
      "zh-CN": "合成模式和输出语言沿用现有 TTS 实时转换。"
    },
    "desktop": true,
    "apply": "host",
    "config": {
      "ENABLE_CUDA_GRAPH": {
        "type": "enum",
        "title": {
          "en-US": "CUDA Graph",
          "zh-CN": "CUDA Graph"
        },
        "default": "auto",
        "scope": "session",
        "options": [
          "auto",
          "0",
          "1"
        ],
        "example_active": true
      },
      "EXP_TTS_MAX_CONCURRENCY": {
        "type": "integer",
        "title": {
          "en-US": "Synthesis concurrency",
          "zh-CN": "合成并发"
        },
        "default": 1,
        "min": 1,
        "max": 2,
        "step": 1,
        "example_active": true
      },
      "TTS_OUTPUT_LANGUAGE": {
        "type": "enum",
        "title": {
          "en-US": "TTS output language",
          "zh-CN": "TTS 输出语言"
        },
        "default": "日文",
        "options": [
          {
            "value": "日文",
            "label": {
              "en-US": "Japanese",
              "zh-CN": "日语"
            }
          },
          {
            "value": "英文",
            "label": {
              "en-US": "English",
              "zh-CN": "English"
            }
          }
        ],
        "example_active": true,
        "description": {
          "en-US": "Language used for sentence splitting and the matching voice reference.",
          "zh-CN": "用于分句并选择匹配的参考声音。"
        }
      }
    }
  },
  {
    "id": "speech_synthesis",
    "title": {
      "en-US": "Speech synthesis",
      "zh-CN": "语音合成"
    },
    "description": {
      "en-US": "The embedded default is Amadeus's low-latency GPT-SoVITS runtime and accepts v1, v2, v2Pro, v2ProPlus, and v3 checkpoints. Remote audio enters the same playback, subtitle, AEC, and mouth-signal pipeline.",
      "zh-CN": "默认使用 Amadeus 低延迟 GPT-SoVITS 运行时，支持 v1、v2、v2Pro、v2ProPlus 和 v3 权重。远程音频共用播放、字幕、回声消除和口型信号管线。"
    },
    "desktop": true,
    "config": {
      "TTS_BACKEND": {
        "type": "string",
        "title": {
          "en-US": "Backend",
          "zh-CN": "后端"
        },
        "example_active": true,
        "default": "gpt_sovits",
        "identifier": true,
        "extension_selection": {
          "kind": "voice_backend",
          "role": "tts"
        }
      }
    },
    "section": "output",
    "apply": "backend_restart",
    "ui_description": {
      "en-US": "Select the shared TTS implementation used by Chat, Wallpaper, and VN speech policies.",
      "zh-CN": "选择聊天、壁纸和 VN 语音策略共享的 TTS 实现。"
    }
  },
  {
    "id": "vision",
    "title": {
      "en-US": "Multimodal & Vision",
      "zh-CN": "多模态与视觉"
    },
    "description": {
      "en-US": "General chat and desktop capture use these settings. VN vision is controlled separately in its game session.",
      "zh-CN": "这些设置用于通用聊天与桌面取图。VN 视觉在对应游戏会话中单独控制。"
    },
    "desktop": true,
    "apply": "host",
    "config": {
      "AMADEUS_VISION_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "General vision (excluding VN)",
          "zh-CN": "通用视觉（不含 VN）"
        },
        "default": false,
        "description": {
          "en-US": "Controls vision outside VN. Each VN session has its own vision setting.",
          "zh-CN": "控制 VN 以外场景的视觉。每个 VN 会话使用自己的视觉设置。"
        },
        "scope": "session",
        "runtime_key": "vision_enabled",
        "true_values": [
          "1",
          "true",
          "yes",
          "on"
        ]
      },
      "AMADEUS_VISION_MODE": {
        "type": "enum",
        "title": {
          "en-US": "Vision Mode",
          "zh-CN": "视觉模式"
        },
        "default": "off",
        "description": {
          "en-US": "On-demand captures when asked; watching attaches one fresh frame to each chat turn",
          "zh-CN": "按需模式在请求时截图；持续观察模式为每轮对话附加新画面"
        },
        "scope": "session",
        "runtime_key": "vision_mode",
        "options": [
          "off",
          "on_demand",
          "watching",
          "self_aware"
        ],
        "icon": "Video"
      },
      "AMADEUS_VISION_SCOPE": {
        "type": "enum",
        "title": {
          "en-US": "Vision Scope",
          "zh-CN": "视觉范围"
        },
        "default": "full_screen",
        "description": {
          "en-US": "Choose what Amadeus may capture for a visual turn",
          "zh-CN": "选择 Amadeus 在视觉轮次中可以采集的范围"
        },
        "scope": "session",
        "runtime_key": "vision_scope",
        "options": [
          "full_screen",
          "current_window",
          "selected_window",
          {
            "value": "wallpaper_surface",
            "label": {
              "en-US": "wallpaper_surface",
              "zh-CN": "壁纸表面"
            },
            "hidden": true
          },
          {
            "value": "region",
            "label": {
              "en-US": "region",
              "zh-CN": "区域"
            },
            "hidden": true
          }
        ],
        "icon": "Video"
      },
      "AMADEUS_VISION_MAX_LONG_SIDE": {
        "type": "integer",
        "title": {
          "en-US": "Vision Image Size",
          "zh-CN": "视觉图像尺寸"
        },
        "default": 960,
        "description": {
          "en-US": "Maximum long edge sent to the model",
          "zh-CN": "发送给模型的最大长边尺寸"
        },
        "scope": "session",
        "runtime_key": "vision_max_long_side",
        "min": 320,
        "max": 4096,
        "step": 1,
        "control": "select",
        "options": [
          "640",
          "960",
          "1280",
          "1600"
        ],
        "icon": "Photo"
      },
      "AMADEUS_VISION_JPEG_QUALITY": {
        "type": "integer",
        "title": {
          "en-US": "Vision JPEG Quality",
          "zh-CN": "视觉 JPEG 质量"
        },
        "default": 68,
        "description": {
          "en-US": "Higher quality increases request payload size",
          "zh-CN": "更高质量会增加请求体积"
        },
        "scope": "session",
        "runtime_key": "vision_jpeg_quality",
        "min": 35,
        "max": 92,
        "step": 1,
        "control": "select",
        "options": [
          "50",
          "68",
          "80",
          "90"
        ],
        "icon": "Photo"
      },
      "AMADEUS_VISION_REGION": {
        "type": "string",
        "title": {
          "en-US": "Vision region",
          "zh-CN": "视觉区域"
        },
        "default": "",
        "scope": "session",
        "runtime_key": "vision_region"
      },
      "AMADEUS_VISION_WINDOW_HANDLE": {
        "type": "string",
        "title": {
          "en-US": "Vision target window",
          "zh-CN": "视觉目标窗口"
        },
        "default": "",
        "description": {
          "en-US": "Capture stops if this window closes or can no longer be verified.",
          "zh-CN": "如果窗口关闭或无法继续验证，采集会停止。"
        },
        "scope": "session",
        "runtime_key": "vision_window_handle"
      }
    }
  },
  {
    "id": "acoustic_pipeline",
    "title": {
      "en-US": "Echo cancellation & interruption",
      "zh-CN": "回声消除与语音打断"
    },
    "description": {
      "en-US": "Realtime AEC and barge-in controls shared by scene microphone paths.",
      "zh-CN": "各场景麦克风路径共享的实时 AEC 与语音打断控制。"
    },
    "desktop": true,
    "config": {
      "AEC_REALTIME_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Realtime echo cancellation",
          "zh-CN": "实时回声消除"
        },
        "default": false,
        "desktop_default": {
          "value": true
        },
        "example_active": false,
        "example": true
      },
      "AEC_REALTIME_BARGE_IN": {
        "type": "boolean",
        "title": {
          "en-US": "Allow microphone interruption",
          "zh-CN": "允许麦克风打断"
        },
        "default": false,
        "desktop_default": {
          "value": true
        },
        "example_active": false,
        "example": true
      },
      "AEC_REALTIME_DELAY_MS": {
        "type": "number",
        "title": {
          "en-US": "AEC reference delay",
          "zh-CN": "AEC 参考延迟"
        },
        "description": {
          "en-US": "Playback-to-microphone reference delay in milliseconds.",
          "zh-CN": "播放到麦克风的参考延迟，单位毫秒。"
        },
        "default": 280,
        "min": 0,
        "max": 2000,
        "step": 10,
        "example_active": false
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "asr_remote",
    "title": {
      "en-US": "Remote transcription API",
      "zh-CN": "远程语音转写 API"
    },
    "description": {
      "en-US": "OpenAI-compatible POST /audio/transcriptions, used only when selected above.",
      "zh-CN": "兼容 OpenAI 的 /audio/transcriptions 接口，仅在上方选择后使用。"
    },
    "desktop": true,
    "config": {
      "ASR_API_BASE_URL": {
        "type": "url",
        "title": {
          "en-US": "API base URL",
          "zh-CN": "API 基础地址"
        },
        "default": "https://api.openai.com/v1",
        "schemes": [
          "http",
          "https"
        ],
        "example_active": false
      },
      "ASR_API_KEY": {
        "type": "string",
        "title": {
          "en-US": "API key",
          "zh-CN": "API 密钥"
        },
        "secret": true,
        "example_active": false
      },
      "ASR_API_MODEL": {
        "type": "string",
        "title": {
          "en-US": "Model",
          "zh-CN": "模型"
        },
        "default": "gpt-4o-mini-transcribe",
        "example_active": false
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "conversation_asr",
    "title": {
      "en-US": "Conversation recognition",
      "zh-CN": "对话语音识别"
    },
    "description": {
      "en-US": "Full transcription after manual listening or Wake handoff. Qwen is the embedded default.",
      "zh-CN": "手动监听或唤醒移交后的完整语音转写；Qwen 是内置默认实现。"
    },
    "desktop": true,
    "config": {
      "ASR_BACKEND": {
        "type": "string",
        "title": {
          "en-US": "Backend",
          "zh-CN": "后端"
        },
        "default": "qwen3_asr",
        "example_active": true,
        "identifier": true,
        "runtime_key": "asr_backend",
        "apply": "host"
      },
      "ASR_LANGUAGE": {
        "type": "string",
        "title": {
          "en-US": "Recognition language",
          "zh-CN": "识别语言"
        },
        "description": {
          "en-US": "auto or an ISO-639-1 language code such as en, ja, or zh.",
          "zh-CN": "auto 或 ISO-639-1 语言代码，例如 en、ja、zh。"
        },
        "default": "auto",
        "example_active": true
      },
      "ASR_CONTEXT": {
        "type": "string",
        "title": {
          "en-US": "Context and terminology",
          "zh-CN": "上下文与术语"
        },
        "description": {
          "en-US": "Prompt or domain vocabulary used by compatible full recognizers.",
          "zh-CN": "供兼容的完整识别器使用的提示或领域词汇。"
        },
        "default": "",
        "example_active": true
      },
      "QWEN3_ASR_MODEL_PATH": {
        "type": "path",
        "title": {
          "en-US": "Qwen model directory",
          "zh-CN": "Qwen 模型目录"
        },
        "description": {
          "en-US": "Leave blank to use the bundled asset path or a compatible model cache.",
          "zh-CN": "留空以使用内置资源路径或兼容的模型缓存。"
        },
        "default": "",
        "example_active": false,
        "example": "assets/models/asr/qwen3-asr-0.6b"
      },
      "QWEN3_ASR_DEVICE": {
        "type": "enum",
        "title": {
          "en-US": "Qwen device",
          "zh-CN": "Qwen 设备"
        },
        "default": "auto",
        "options": [
          "auto",
          "cpu",
          "cuda"
        ],
        "example_active": true
      },
      "QWEN3_ASR_REQUIRE_CUDA": {
        "type": "boolean",
        "true_values": [
          "1",
          "true",
          "yes",
          "on"
        ],
        "title": {
          "en-US": "Require Qwen CUDA",
          "zh-CN": "要求 Qwen 使用 CUDA"
        },
        "default": false,
        "example_active": true
      },
      "QWEN3_ASR_CUDA_GRAPH": {
        "type": "boolean",
        "true_values": [
          "1",
          "true",
          "yes",
          "on"
        ],
        "title": {
          "en-US": "Qwen CUDA Graph",
          "zh-CN": "Qwen CUDA Graph"
        },
        "description": {
          "en-US": "Reduce decoding latency on supported NVIDIA devices. Turn off to use official decoding. This setting is independent of TTS.",
          "zh-CN": "在支持的 NVIDIA 设备上降低解码延迟；关闭后使用官方解码。此设置独立于 TTS。"
        },
        "default": true,
        "example_active": true
      },
      "QWEN3_ASR_FLASH_ATTN": {
        "type": "boolean",
        "true_values": [
          "1",
          "true",
          "yes",
          "on"
        ],
        "title": {
          "en-US": "Qwen FlashAttention",
          "zh-CN": "Qwen FlashAttention"
        },
        "description": {
          "en-US": "Accelerate audio encoding on supported NVIDIA devices. Turn off to use PyTorch attention for compatibility or transcription comparison.",
          "zh-CN": "在支持的 NVIDIA 设备上加速音频编码；关闭后使用 PyTorch 注意力实现，可用于兼容性或转写结果对比。"
        },
        "default": true,
        "example_active": true
      },
      "MICROPHONE_DEVICE_INDEX": {
        "type": "integer",
        "title": {
          "en-US": "Microphone",
          "zh-CN": "麦克风"
        },
        "description": {
          "en-US": "Connect the backend to enumerate installed microphones.",
          "zh-CN": "连接后端以列出已安装的麦克风。"
        },
        "default": -1,
        "example_active": false
      },
      "MICROPHONE_PREFERRED_NAME": {
        "type": "string",
        "title": {
          "en-US": "Preferred microphone name",
          "zh-CN": "首选麦克风名称"
        },
        "description": {
          "en-US": "Optional partial-name fallback when device indices change.",
          "zh-CN": "设备索引变化时，可用部分名称匹配备用设备。"
        },
        "default": "",
        "example_active": false,
        "example": "FreeBuds"
      },
      "ASR_LISTEN_TIMEOUT_SECONDS": {
        "type": "number",
        "title": {
          "en-US": "Wait for speech",
          "zh-CN": "等待说话"
        },
        "description": {
          "en-US": "Seconds to wait for speech to begin after listening starts.",
          "zh-CN": "开始聆听后等待说话的秒数。"
        },
        "default": 15,
        "min": 1,
        "max": 120,
        "step": 1,
        "example_active": true
      },
      "ASR_VAD_SILENCE_MS": {
        "type": "integer",
        "title": {
          "en-US": "End-of-speech pause",
          "zh-CN": "语音结束停顿"
        },
        "description": {
          "en-US": "Silence required before a spoken turn is considered complete.",
          "zh-CN": "将本轮语音视为结束前所需的静音时长。"
        },
        "default": 350,
        "min": 100,
        "max": 3000,
        "step": 50,
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "tts_emotion_references",
    "title": {
      "en-US": "Emotion voice references",
      "zh-CN": "情绪语音参考"
    },
    "description": {
      "en-US": "Use an optional emotion voice pack for Windows CUDA V3 Japanese speech. References are prepared at startup.",
      "zh-CN": "为 Windows CUDA V3 日语语音启用可选情绪包，启动时提前准备参考音频。"
    },
    "desktop": true,
    "config": {
      "ENABLE_EXPERIMENTAL_V3_EMOTION_ROUTING": {
        "type": "boolean",
        "title": {
          "en-US": "Enable emotion voice references",
          "zh-CN": "启用情绪语音参考"
        },
        "description": {
          "en-US": "Default off. Install the optional voice-kurisu-emotions pack and restart. Turning this off restores default reference speech.",
          "zh-CN": "默认关闭。安装可选情绪参考包并重启后生效，关闭后恢复默认参考语音。"
        },
        "default": false,
        "accepted_values": [
          "true",
          "false",
          "1",
          "0",
          "yes",
          "no"
        ],
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "tts_japanese_dictionary",
    "title": {
      "en-US": "Japanese pronunciation dictionary",
      "zh-CN": "日语发音词典"
    },
    "description": {
      "en-US": "Use the bundled Japanese pronunciation dictionary or an explicitly installed independent version.",
      "zh-CN": "使用应用随附的日语读音词典，或显式安装的独立版本。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "ENABLE_JAPANESE_USER_DICTIONARY": {
        "type": "boolean",
        "title": {
          "en-US": "Use installed Japanese dictionaries",
          "zh-CN": "使用已安装的日语词典"
        },
        "description": {
          "en-US": "Application distributions include a default dictionary. Explicit dictionary updates or rollbacks take precedence; personal entries are preserved. Turn off to use the base dictionary and restart the backend.",
          "zh-CN": "应用发行包已包含默认词典。显式安装的更新或回退版本优先生效，个人词条保留。关闭后使用基础词典；更改后需重启后端。"
        },
        "default": true,
        "accepted_values": [
          "true",
          "false",
          "1",
          "0",
          "yes",
          "no"
        ],
        "example_active": true
      }
    }
  },
  {
    "id": "tts_japanese_reading",
    "title": {
      "en-US": "Experimental Japanese contextual readings",
      "zh-CN": "实验性日语语境读音"
    },
    "description": {
      "en-US": "Optional experiment with known reading regressions. Installing the model does not enable it.",
      "zh-CN": "存在已知读音回归的可选实验；安装模型不会自动启用。"
    },
    "desktop": true,
    "apply": "backend_restart",
    "config": {
      "ENABLE_JAPANESE_CONTEXT_READING": {
        "type": "boolean",
        "title": {
          "en-US": "Use installed context-reading model",
          "zh-CN": "使用已安装的语境读音模型"
        },
        "description": {
          "en-US": "Default off; known context errors remain. CPU inference adds hundreds of MiB of process memory; usage varies with runtime and workload. Install japanese-context-reading separately; no automatic download. Restart the backend after changes.",
          "zh-CN": "默认关闭，仍有已知语境误读。CPU 推理会增加数百 MiB 进程内存，用量随运行时与负载变化。需单独安装 japanese-context-reading，不会自动下载；更改后重启后端生效。"
        },
        "default": false,
        "accepted_values": [
          "true",
          "false",
          "1",
          "0",
          "yes",
          "no"
        ],
        "example_active": true
      }
    }
  },
  {
    "id": "voice_reference_profile",
    "title": {
      "en-US": "Voice reference profile",
      "zh-CN": "声音参考配置"
    },
    "description": {
      "en-US": "Shared reference audio and transcripts used only by TTS backends that support reference conditioning.",
      "zh-CN": "共享参考音频与文本，仅由支持参考条件的 TTS 后端使用。"
    },
    "desktop": true,
    "config": {
      "TTS_REF_AUDIO_JA": {
        "type": "path",
        "title": {
          "en-US": "Japanese reference audio",
          "zh-CN": "日文参考音频"
        },
        "default": "./assets/audio/reference/kurisu_reference.wav",
        "example_active": true,
        "example": "assets/audio/reference/kurisu_reference.wav"
      },
      "TTS_REF_TEXT_JA": {
        "type": "string",
        "title": {
          "en-US": "Japanese reference transcript",
          "zh-CN": "日文参考文本"
        },
        "default": "そういえば,正式に自己紹介していませんでしたね……牧瀬紅莉栖です.改めてまして,よろしく",
        "example_active": true,
        "example": "そういえば、まともに自己紹介してませんでしたね。マキセクリスです。改めまして、よろしく。"
      },
      "TTS_REF_AUDIO_EN": {
        "type": "path",
        "title": {
          "en-US": "English reference audio",
          "zh-CN": "英文参考音频"
        },
        "default": "./assets/audio/reference/english_recording.wav",
        "example_active": true,
        "example": "assets/audio/reference/english_recording.wav"
      },
      "TTS_REF_TEXT_EN": {
        "type": "string",
        "title": {
          "en-US": "English reference transcript",
          "zh-CN": "英文参考文本"
        },
        "default": "",
        "example_active": true
      }
    },
    "apply": "backend_restart"
  },
  {
    "id": "wake_asr",
    "title": {
      "en-US": "Wake recognition",
      "zh-CN": "唤醒识别"
    },
    "description": {
      "en-US": "Independent always-on recognizer; it may use a different local backend from Conversation recognition.",
      "zh-CN": "独立的常驻唤醒识别器，可以使用与对话识别不同的本地后端。"
    },
    "desktop": true,
    "config": {
      "WAKE_ENABLED": {
        "type": "boolean",
        "title": {
          "en-US": "Wake service",
          "zh-CN": "唤醒服务"
        },
        "default": false,
        "desktop_default": {
          "value": true,
          "platforms": [
            "win32"
          ]
        },
        "example_active": true
      },
      "WAKE_PHRASES": {
        "type": "string",
        "title": {
          "en-US": "Wake phrases",
          "zh-CN": "唤醒词"
        },
        "default": "hi amadeus,hey amadeus,hello amadeus,high amadeus,hi amadues,hey amadues,hello amadues,high amadues,hi amadius,hey amadius,hello amadius,hi i'm as,hi im as,hi ims,hi i'ms,hi i am as,嗨阿玛迪斯,嘿阿玛迪斯,你好阿玛迪斯,嗨阿马迪斯,嘿阿马迪斯,你好阿马迪斯,ハイアマデウス,ヘイアマデウス,アマデウス",
        "example_active": false,
        "example": "Hey Amadeus,Hi Amadeus"
      },
      "WAKE_AUTO_SEND_TO_CHAT": {
        "type": "boolean",
        "title": {
          "en-US": "Send command to Chat",
          "zh-CN": "将指令发送至聊天"
        },
        "default": true,
        "example_active": true
      },
      "WAKE_ASR_BACKEND": {
        "type": "enum",
        "title": {
          "en-US": "Wake backend",
          "zh-CN": "唤醒后端"
        },
        "default": "sense_voice",
        "options": [
          "sense_voice",
          "qwen3_asr"
        ],
        "example_active": true
      },
      "WAKE_SENSEVOICE_LANGUAGES": {
        "type": "string",
        "title": {
          "en-US": "Wake languages",
          "zh-CN": "唤醒语言"
        },
        "default": "en",
        "example_active": true
      },
      "SENSEVOICE_LANGUAGE": {
        "type": "enum",
        "title": {
          "en-US": "SenseVoice conversation language",
          "zh-CN": "SenseVoice 对话语言"
        },
        "default": "en",
        "options": [
          "auto",
          "en",
          "zh",
          "ja",
          "yue",
          "ko"
        ],
        "example_active": true
      },
      "SENSEVOICE_MODEL_PATH": {
        "type": "path",
        "title": {
          "en-US": "SenseVoice model path",
          "zh-CN": "SenseVoice 模型路径"
        },
        "default": "",
        "example_active": false,
        "example": "C:\\path\\to\\SenseVoiceSmall"
      }
    },
    "apply": "backend_restart"
  }
]
