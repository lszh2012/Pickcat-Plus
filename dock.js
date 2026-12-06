/* PICKCAT Plus · 首页右侧胶囊导航（只在首页出现）
 * 图标来自 MingCute Icon（MIT / Apache-2.0），只内联用到的 10 对，不引运行时依赖。
 * 独立 content script：删掉本文件 + manifest 里那一条即可整块移除。
 */
(function () {
  'use strict';

  var HOST_ID = 'pickcat-dock-host';

  var ICO = {"home":{"l":"<path fill=\"currentColor\" d=\"M4 11h-.997l-.246-.031a1.01 1.01 0 0 1-.67-1.374c.077-.174.161-.262.301-.386l8.384-6.521a2.13 2.13 0 0 1 1.098-.413c.494-.032.96.128 1.358.413l8.384 6.521c.14.124.224.211.3.385a1.01 1.01 0 0 1-.668 1.375l-.247.031H20v8a2.1 2.1 0 0 1-.376 1.162c-.38.531-.979.814-1.624.838H6c-1.135-.042-1.958-.865-2-2Zm1.622-1.772c.24.219.356.442.378.772v8.943l.006.051h11.988l.006-.051V10c.022-.33.138-.553.378-.772L12 4.277Z\"/>","f":"<path fill=\"currentColor\" d=\"M20 11v8c-.046 1.147-.853 1.954-2 2H6c-.641-.026-1.229-.292-1.614-.819C4.129 19.83 4.017 19.43 4 19v-8h-.997l-.227-.024c-.62-.136-.961-.867-.669-1.431c.077-.15.154-.225.281-.336l8.384-6.521c.422-.296.892-.461 1.414-.412c.392.036.723.188 1.042.412l8.384 6.521c.621.538.466 1.58-.388 1.767l-.227.024Z\"/>"},"heart":{"l":"<path fill=\"currentColor\" d=\"M12 4.347c4.146-3.374 9.327.044 9.931 4.814c.537 4.244-2.433 7.339-5.649 9.606c-.713.503-1.453.969-2.207 1.407c-.398.231-.797.494-1.229.657a2.5 2.5 0 0 1-.997.144c-.798-.041-1.518-.552-2.183-.953a31 31 0 0 1-1.914-1.231C4.135 16.27.954 12.663 2.324 7.962C3.555 3.738 8.311 1.345 12 4.347m-1.44 1.407c-2.08-1.532-4.577-.53-5.793 1.558a5.7 5.7 0 0 0-.756 2.551c-.181 3.179 2.493 5.611 4.872 7.279c.18.126 2.729 1.878 3.165 1.833c.266-.027.539-.253.76-.379c.79-.453 1.564-.932 2.309-1.454c2.952-2.07 6.007-5.161 4.489-9.057c-.392-1.008-1.086-1.914-2.01-2.489c-1.172-.729-2.604-.79-3.8-.079a4.6 4.6 0 0 0-.712.527c-.34.303-.586.661-1.084.661c-.628 0-.984-.616-1.44-.951\"/>","f":"<path fill=\"currentColor\" d=\"M12 4.338c.675-.496 1.353-.915 2.169-1.142c3.612-1.003 6.877 1.873 7.639 5.271c1.045 4.656-2.47 8.475-6.084 10.828C14.94 19.805 12.957 21 12 21s-2.94-1.195-3.724-1.705c-3.614-2.353-7.129-6.172-6.084-10.828c.762-3.398 4.027-6.274 7.639-5.271c.816.227 1.494.646 2.169 1.142\"/>"},"fire":{"l":"<path fill=\"currentColor\" d=\"M11.572 15.521c-1.051.849-1.929 1.897-1.751 3.327c.049.389.166.767.312 1.13c.222.551.596 1.041.172 1.616l-.188.193a1 1 0 0 1-.494.205c-.48.06-1.343-.193-1.806-.352c-2.174-.745-4.09-2.475-4.733-4.725c-.741-2.593.321-5.103 2.077-7.02c.527-.575 1.127-1.066 1.681-1.612q.672-.662 1.247-1.41c.686-.891 1.279-1.874 1.643-2.942l.163-.544c.097-.376.099-.784.384-1.08c.635-.66 1.378-.118 1.944.311a8.26 8.26 0 0 1 2.77 3.679c.194-.425.465-.781.977-.797c.187-.005.372.042.533.136c.205.119.38.334.535.502a18 18 0 0 1 2.054 2.731c.706 1.143 1.312 2.382 1.643 3.688c.602 2.379.229 5.279-1.451 7.153c-1.108 1.237-2.714 1.864-4.313 2.159c-.697.129-1.599.335-1.911-.529c-.136-.374.012-.754.078-1.125c.109-.613.193-1.261.09-1.882c-.12-.721-.602-1.251-1.02-1.821a10 10 0 0 1-.636-.991m3.648 4.251c2.05-.596 3.243-1.526 3.648-3.701a7.4 7.4 0 0 0 .107-2.043c-.191-1.994-1.433-4.085-2.648-5.633c-.292.612-.694 1.14-1.309 1.46c-.317.165-.666.2-.991.026a1 1 0 0 1-.374-.35c-.188-.299-.144-.621-.172-.959a6 6 0 0 0-.148-.903c-.285-1.155-.904-2.151-1.751-2.977c-.728 1.899-1.88 3.576-3.325 5.004l-1.152 1.065c-.594.579-1.134 1.222-1.546 1.944c-1.548 2.712-.436 5.559 2.349 6.818c-.409-2.341.523-4.02 2.32-5.491l.624-.471c.393-.274.817-.642 1.334-.543c.583.11.698.534.891 1.013q.176.435.425.832c.302.486.684.914.998 1.392c.704 1.071.845 2.262.72 3.517\"/>","f":"<path fill=\"currentColor\" d=\"m14.995 6.287l.731-1.475c.588.588 1.189 1.161 1.727 1.796a18.4 18.4 0 0 1 1.98 2.837c1.378 2.435 2.018 4.997 1.224 7.753a6.23 6.23 0 0 1-3.4 3.974c-1.305.608-2.709.774-4.123.93c.966-.606 1.47-1.253 1.866-2.329c.386-1.05.293-2.043-.217-3.039c-.408-.797-1.069-1.428-1.484-2.222c-.333-.637-.527-1.359-.752-2.033c-1.001.626-2.021 1.226-2.881 2.046c-1.495 1.426-2.321 3.237-1.51 5.248c.174.429.417.823.712 1.18c.38.458.83.81 1.327 1.13c-1.376-.152-2.445-.334-3.675-1.019c-3.214-1.79-4.599-5.347-3.014-8.739c.528-1.13 1.311-2.125 2.2-2.993l1.139-1.051q.67-.662 1.243-1.407c.78-1.013 1.448-2.152 1.784-3.394c.157-.58.307-1.635.383-2.093c.439.263 1.391.81 1.897 1.177c1.36.988 2.199 2.191 2.843 3.723\"/>"},"time":{"l":"<path fill=\"currentColor\" d=\"m13 11.586l2.707 2.707c.359.409.404 1.01 0 1.414s-1.005.359-1.414 0l-3-3l-.159-.207c-.101-.175-.121-.302-.134-.5V7c.03-.451.288-.844.741-.966c.656-.176 1.217.327 1.259.966Zm-1.742 10.386c-1.75-.119-3.446-.731-4.895-1.712C1.054 16.668.538 9.075 5.166 4.701a9.8 9.8 0 0 1 3.148-1.999a10.2 10.2 0 0 1 4.428-.674c1.75.119 3.446.731 4.895 1.712c5.309 3.592 5.825 11.185 1.197 15.559a9.8 9.8 0 0 1-3.148 1.999a10.2 10.2 0 0 1-4.428.674m.116-17.947a8 8 0 0 0-4.377 1.733C2.03 9.744 3.51 17.709 9.585 19.629a8 8 0 0 0 7.418-1.387c4.967-3.985 3.487-11.951-2.588-13.871a8.1 8.1 0 0 0-3.041-.346\"/>","f":"<path fill=\"currentColor\" d=\"M12.746 2.027a10 10 0 0 1 4.699 1.584c5.563 3.618 6.124 11.579 1.116 15.936a10 10 0 0 1-2.998 1.8a10.1 10.1 0 0 1-4.309.626a10 10 0 0 1-4.699-1.584C.992 16.771.431 8.81 5.439 4.453a10 10 0 0 1 2.998-1.8a10.1 10.1 0 0 1 4.309-.626M13 11.586V7c-.036-.63-.584-1.124-1.229-.974c-.466.109-.745.514-.771.974v5c.01.201.055.385.168.555l.125.152l3 3c.41.359 1.009.405 1.414 0s.359-1.004 0-1.414Z\"/>"},"video":{"l":"<path fill=\"currentColor\" d=\"M10.237 7.593c.348.105.712.315 1.038.473a31 31 0 0 1 3.488 1.978c.413.271 1.41.854 1.626 1.288l.131.561l-.13.562l-.302.362l-.588.426a30.4 30.4 0 0 1-4.6 2.656l-.664.296l-.464.081l-.553-.168l-.42-.395l-.162-.442l-.075-.728a31 31 0 0 1-.064-4.413l.097-1.229l.042-.384l.162-.443l.421-.394l.552-.168Zm.279 6.272a31 31 0 0 0 3.414-1.972a31 31 0 0 0-3.414-1.971a31 31 0 0 0 0 3.943m9.942-10.819c.9.21 1.49.995 1.542 1.897v14.114c-.026.445-.153.846-.435 1.198c-.377.47-.915.711-1.508.745H3.943c-.593-.034-1.131-.275-1.508-.745c-.282-.352-.409-.753-.435-1.198V4.943c.063-1.1.843-1.88 1.943-1.943h16.114ZM4.006 5.006v13.988h15.988V5.006Z\"/>","f":"<path fill=\"currentColor\" d=\"M20.324 3.026C21.308 3.186 21.961 4.031 22 5v14c-.022.535-.202 1.03-.586 1.414s-.879.564-1.414.586H4c-.535-.022-1.03-.202-1.414-.586S2.022 19.535 2 19V5c.046-1.146.854-1.954 2-2h16ZM9.652 7.553a1.25 1.25 0 0 0-.885.627c-.219.403-.206 1.029-.238 1.475a31 31 0 0 0 0 4.478c.051.698.011 1.55.704 1.951c.194.113.42.172.645.167c.457-.011.991-.334 1.392-.528a31 31 0 0 0 3.893-2.247c.661-.448 1.519-.905 1.299-1.859a1.2 1.2 0 0 0-.249-.506c-.271-.327-.709-.568-1.055-.802a31 31 0 0 0-4.255-2.419c-.251-.117-.52-.267-.794-.326a1.2 1.2 0 0 0-.457-.011\"/>"},"grid":{"l":"<path fill=\"currentColor\" d=\"M9.114 15.007c1.088.099 1.846.901 1.886 1.993v2c-.018.494-.18.961-.513 1.333c-.384.428-.918.646-1.487.667H5c-.569-.021-1.103-.239-1.487-.667C3.18 19.961 3.018 19.494 3 19v-2c.042-1.135.865-1.958 2-2h4Zm-4.108 1.999v1.988h3.988v-1.988Zm14.108-5.999c1.088.099 1.846.901 1.886 1.993v6c-.042 1.135-.865 1.958-2 2h-4a2.1 2.1 0 0 1-.976-.258c-.639-.358-.997-1.021-1.024-1.742v-6c.042-1.135.865-1.958 2-2h4Zm-4.108 1.999v5.988h3.988v-5.988ZM9.114 3.007C10.202 3.106 10.96 3.908 11 5v6c-.042 1.135-.865 1.958-2 2H5a2.1 2.1 0 0 1-.976-.258C3.385 12.384 3.027 11.721 3 11V5c.042-1.135.865-1.958 2-2h4ZM5.006 5.006v5.988h3.988V5.006Zm14.108-1.999C20.202 3.106 20.96 3.908 21 5v2c-.018.494-.18.961-.513 1.333c-.384.428-.918.646-1.487.667h-4c-.569-.021-1.103-.239-1.487-.667C13.18 7.961 13.018 7.494 13 7V5c.042-1.135.865-1.958 2-2h4Zm-4.108 1.999v1.988h3.988V5.006Z\"/>","f":"<path fill=\"currentColor\" d=\"M9.324 15.026c.984.16 1.637 1.005 1.676 1.974v2c-.022.535-.202 1.03-.586 1.414S9.535 20.978 9 21H5c-.535-.022-1.03-.202-1.414-.586S3.022 19.535 3 19v-2c.046-1.146.854-1.954 2-2h4Zm10-4c.984.16 1.637 1.005 1.676 1.974v6c-.046 1.146-.854 1.954-2 2h-4a2.1 2.1 0 0 1-.919-.223C13.403 20.426 13.03 19.748 13 19v-6c.046-1.146.854-1.954 2-2h4Zm-10-8C10.308 3.186 10.961 4.031 11 5v6c-.046 1.146-.854 1.954-2 2H5a2.1 2.1 0 0 1-.919-.223C3.403 12.426 3.03 11.748 3 11V5c.046-1.146.854-1.954 2-2h4Zm10 0C20.308 3.186 20.961 4.031 21 5v2c-.022.535-.202 1.03-.586 1.414S19.535 8.978 19 9h-4c-.535-.022-1.03-.202-1.414-.586S13.022 7.535 13 7V5c.046-1.146.854-1.954 2-2h4Z\"/>"},"plus":{"l":"<path fill=\"currentColor\" d=\"M13 13v3c-.05.755-.802 1.269-1.5.866a1 1 0 0 1-.366-.366c-.101-.175-.121-.302-.134-.5v-3H8c-.755-.05-1.269-.802-.866-1.5c.088-.152.214-.278.366-.366c.175-.101.302-.121.5-.134h3V8c.05-.755.802-1.269 1.5-.866c.152.088.278.214.366.366c.101.175.121.302.134.5v3h3c.755.05 1.269.802.866 1.5a1 1 0 0 1-.366.366c-.175.101-.302.121-.5.134Zm5.809 6.325a10 10 0 0 1-3.791 2.212a10.1 10.1 0 0 1-4.563.345a10 10 0 0 1-3.503-1.247C1.179 17.254.289 9.233 5.192 4.675a10 10 0 0 1 3.79-2.212a10.1 10.1 0 0 1 4.563-.345a10 10 0 0 1 3.503 1.247c5.773 3.381 6.663 11.402 1.761 15.96m-7.435-15.3a8 8 0 0 0-4.377 1.733C2.03 9.744 3.51 17.709 9.585 19.629a8 8 0 0 0 7.418-1.387c4.967-3.985 3.487-11.951-2.588-13.871a8.1 8.1 0 0 0-3.041-.346\"/>","f":"<path fill=\"currentColor\" d=\"M12.746 2.027a10 10 0 0 1 4.699 1.584c5.563 3.618 6.124 11.579 1.116 15.936a10 10 0 0 1-2.998 1.8a10.1 10.1 0 0 1-4.309.626a10 10 0 0 1-4.699-1.584C.992 16.771.431 8.81 5.439 4.453a10 10 0 0 1 2.998-1.8a10.1 10.1 0 0 1 4.309-.626M11 11H8a1 1 0 0 0-.44.102c-.967.473-.599 1.838.44 1.898h3v3c.06 1.039 1.425 1.407 1.898.44A1 1 0 0 0 13 16v-3h3a1 1 0 0 0 .44-.102c.967-.473.599-1.838-.44-1.898h-3V8a1 1 0 0 0-.102-.44C12.425 6.593 11.06 6.961 11 8Z\"/>"},"bell":{"l":"<path fill=\"currentColor\" d=\"M8.128 18H4.162c-.73-.031-1.263-.714-1.047-1.433l.063-.159l1.699-3.398c.055-.121.088-.2.108-.328L5 12.489V9c.009-.449.04-.84.118-1.282c.583-3.276 3.605-5.764 6.929-5.717c3.319.047 6.248 2.416 6.835 5.717c.078.442.109.833.118 1.282v3.489l.015.193c.02.128.053.207.108.328l1.699 3.398l.063.159c.216.719-.316 1.402-1.047 1.433h-3.966c-1.148 3.988-6.596 3.988-7.744 0m2.142 0c.89 1.338 2.57 1.338 3.46 0Zm-4.652-2h12.764l-1.065-2.13a3.2 3.2 0 0 1-.29-.957L17 12.528V9.024a5.5 5.5 0 0 0-.201-1.428c-1.203-4.126-6.756-4.887-9.038-1.248c-.509.813-.738 1.723-.761 2.676v3.504l-.027.385a3.2 3.2 0 0 1-.29.957Z\"/>","f":"<path fill=\"currentColor\" d=\"M9.175 19h5.651c-.195.46-.425.864-.796 1.207c-1.234 1.138-3.223 1.015-4.31-.261c-.245-.289-.398-.601-.545-.946m3.429-16.974c3.127.266 5.764 2.687 6.295 5.78c.077.451.091.737.101 1.194v3.528l.027.23l.079.217l1.717 3.433c.214.492.108 1.062-.343 1.386a1.15 1.15 0 0 1-.642.206H4.162a1.1 1.1 0 0 1-.451-.095c-.586-.262-.779-.934-.533-1.497l1.717-3.433l.078-.217l.027-.23V9c.01-.457.024-.743.102-1.194c.612-3.569 3.9-6.088 7.502-5.78\"/>"},"moon":{"l":"<path fill=\"currentColor\" d=\"M10.625 20.896a9 9 0 0 1-3.67-1.443a9.06 9.06 0 0 1-3.259-3.982a9 9 0 0 1-.42-1.26c-.164-.651-.327-1.384.419-1.736c.195-.092.419-.118.63-.074c.274.057.521.206.787.294l.607.167c.428.094.842.137 1.281.138a6.03 6.03 0 0 0 4.777-2.369a6.03 6.03 0 0 0 1.188-4.282a6 6 0 0 0-.269-1.237c-.188-.568-.537-1.046-.105-1.603a1 1 0 0 1 .331-.276c.198-.103.411-.127.63-.097c1.457.2 3.024.979 4.153 1.905c5.506 4.515 3.804 13.395-2.988 15.542a9.1 9.1 0 0 1-4.092.313m-5.001-6.015a7.1 7.1 0 0 0 1.849 2.457a7 7 0 0 0 3.887 1.633c4.849.439 8.686-4.14 7.387-8.84a7 7 0 0 0-1.409-2.658a7.1 7.1 0 0 0-2.457-1.849c.089.683.148 1.343.092 2.032c-.294 3.636-3.074 6.653-6.675 7.239c-.901.147-1.774.104-2.674-.014\"/>","f":"<path fill=\"currentColor\" d=\"M13.574 3.137c1.471.211 3.002.972 4.142 1.911c5.493 4.52 3.788 13.389-2.999 15.534a9 9 0 0 1-10.064-3.383a9 9 0 0 1-1.374-2.968c-.032-.126-.164-.623-.157-.869c.018-.614.618-1.086 1.219-.953c.271.06.517.204.78.291l.604.164c.425.092.839.134 1.275.136a6.03 6.03 0 0 0 4.777-2.37a6.03 6.03 0 0 0 .923-5.509c-.173-.527-.495-1.003-.152-1.534q.105-.163.263-.277c.225-.162.491-.212.763-.173\"/>"},"gear":{"l":"<path fill=\"currentColor\" d=\"M18 19v1l-.034.259c-.226.842-1.396.996-1.832.241c-.23-.398-.134-1.148-.134-1.5H4c-.543-.036-1-.428-1-1s.457-.964 1-1h12v-1l.034-.259c.226-.842 1.396-.996 1.832-.241c.23.398.134 1.148.134 1.5h2c.198.013.325.033.5.134c.755.436.601 1.606-.241 1.832L20 19ZM8 13c0 .352.096 1.102-.134 1.5c-.436.755-1.606.601-1.832-.241L6 14v-1H4c-.198-.013-.325-.033-.5-.134c-.755-.436-.601-1.606.241-1.832L4 11h2v-1l.034-.259c.226-.842 1.396-.996 1.832-.241c.23.398.134 1.148.134 1.5h12c.543.036 1 .428 1 1s-.457.964-1 1Zm10-6v1l-.034.259c-.226.842-1.396.996-1.832.241C15.904 8.102 16 7.352 16 7H4c-.543-.036-1-.428-1-1s.457-.964 1-1h12c0-.352-.096-1.102.134-1.5c.436-.755 1.606-.601 1.832.241L18 4v1h2c.198.013.325.033.5.134c.755.436.601 1.606-.241 1.832L20 7Z\"/>","f":"<path fill=\"currentColor\" d=\"M18.5 16.5H20c.204.009.331.023.523.094c1.178.437 1.318 2.067.234 2.701A1.6 1.6 0 0 1 20 19.5h-1.5c0 .443.027.861-.205 1.257c-.634 1.084-2.264.944-2.701-.234c-.123-.33-.094-.678-.094-1.023H4c-.816-.037-1.5-.655-1.5-1.5s.684-1.463 1.5-1.5h11.5c0-.443-.027-.861.205-1.257c.634-1.084 2.264-.944 2.701.234c.123.33.094.678.094 1.023m-10-6H20c.816.037 1.5.655 1.5 1.5s-.684 1.463-1.5 1.5H8.5c0 .443.027.861-.205 1.257c-.634 1.084-2.264.944-2.701-.234c-.123-.33-.094-.678-.094-1.023H4a1.5 1.5 0 0 1-.523-.094c-1.178-.437-1.318-2.067-.234-2.701c.237-.139.486-.193.757-.205h1.5c0-.345-.029-.693.094-1.023c.437-1.178 2.067-1.318 2.701-.234c.232.396.205.814.205 1.257m10-6H20c.271.012.52.066.757.205c1.084.634.944 2.264-.234 2.701A1.5 1.5 0 0 1 20 7.5h-1.5c0 .443.027.861-.205 1.257c-.634 1.084-2.264.944-2.701-.234c-.123-.33-.094-.678-.094-1.023H4c-.816-.037-1.5-.655-1.5-1.5S3.184 4.537 4 4.5h11.5c0-.443-.027-.861.205-1.257c.634-1.084 2.264-.944 2.701.234c.123.33.094.678.094 1.023\"/>"}};

  var CSS = "\n:host { all: initial; }\n* { box-sizing: border-box; }\n.dock {\n  position: fixed; right: 0; top: 50%;\n  transform: translate(var(--tuck, 0), -50%);\n  z-index: 2147482000;\n  display: flex; flex-direction: column; gap: 6px;\n  padding: 8px; margin: 0;\n  border: 1px solid var(--bd);\n  border-left: 0;\n  border-radius: 26px 0 0 26px;\n  background: var(--bg);\n  backdrop-filter: blur(20px) saturate(170%);\n  -webkit-backdrop-filter: blur(20px) saturate(170%);\n  box-shadow: -8px 10px 34px rgba(0, 0, 0, .28);\n  font-family: -apple-system, \"Segoe UI\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif;\n  opacity: .86;\n  transition: transform .32s cubic-bezier(.22,.61,.36,1), opacity .2s ease;\n  pointer-events: auto;\n  --fg: #1a1a1a;\n  --fg2: #6b6b6b;\n  --bg: rgba(255,255,255,.86);\n  --bd: rgba(0,0,0,.08);\n  --hover: rgba(0,0,0,.06);\n  --brand: #fa322d;\n}\n.dock[data-dark=\"1\"] {\n  --fg: #ededed;\n  --fg2: #a3a3a3;\n  --bg: rgba(26,27,32,.86);\n  --bd: rgba(255,255,255,.1);\n  --hover: rgba(255,255,255,.1);\n}\n.dock[data-state=\"tucked\"] { --tuck: 30px; opacity: .55; }\n.dock[data-state=\"peek\"] { --tuck: 14px; opacity: .82; }\n.dock[data-state=\"open\"] { --tuck: 0; opacity: 1; }\n\n.item {\n  position: relative;\n  display: flex; align-items: center; gap: 10px;\n  height: 44px; width: 44px; padding: 0 12px;\n  border: 0; border-radius: 22px;\n  background: transparent; color: var(--fg2);\n  font: inherit; font-size: 14px; line-height: 1;\n  cursor: pointer; overflow: hidden; white-space: nowrap;\n  transition: width .28s cubic-bezier(.22,.61,.36,1), background .18s ease, color .18s ease;\n}\n.dock[data-state=\"open\"] .item { width: 148px; }\n.item svg { flex: 0 0 22px; width: 22px; height: 22px; }\n.item .ico-f { display: none; }\n.item.on .ico-l { display: none; }\n.item.on .ico-f { display: block; }\n.item.on { background: var(--hover); color: var(--fg); }\n.item:hover { background: var(--hover); color: var(--fg); }\n.item .txt { opacity: 0; transition: opacity .2s ease; }\n.dock[data-state=\"open\"] .item .txt { opacity: 1; }\n\n.item.brand { background: var(--brand); color: #fff; }\n.item.brand:hover { background: #e22a26; }\n.item.brand .txt { opacity: 1; }\n\n.sep { height: 1px; margin: 4px 8px; background: var(--bd); }\n\n.fly {\n  position: fixed; z-index: 2147482001;\n  min-width: 176px; padding: 6px;\n  border-radius: 14px;\n  border: 1px solid var(--bd);\n  background: var(--bg);\n  backdrop-filter: blur(20px) saturate(170%);\n  -webkit-backdrop-filter: blur(20px) saturate(170%);\n  box-shadow: 0 12px 32px rgba(0,0,0,.24);\n  display: none;\n}\n.fly.open { display: block; }\n.fly a {\n  display: block; padding: 9px 12px;\n  border-radius: 9px; color: var(--fg2);\n  font-size: 13.5px; line-height: 1.3; text-decoration: none;\n}\n.fly a:hover { background: var(--hover); color: var(--fg); }\n.fly a.on { color: var(--brand); }\n\n@media (max-width: 720px) {\n  .dock {\n    top: auto; bottom: 0; right: 50%;\n    transform: translate(50%, var(--tuck, 0));\n    flex-direction: row;\n    border-radius: 20px 20px 0 0;\n    border-left: 1px solid var(--bd); border-bottom: 0;\n    max-width: 100vw; overflow-x: auto;\n  }\n  .dock[data-state=\"open\"] .item { width: 44px; }\n  .item .txt, .dock[data-state=\"open\"] .item .txt { display: none; }\n  .sep { width: 1px; height: auto; margin: 8px 4px; }\n}\n";

  var FEED = [
    { id: 'home', label: '首页', icon: 'home', href: '/' },
    { id: 'following', label: '关注', icon: 'heart', href: '/?sort=following' },
    { id: 'recommended', label: '推荐', icon: 'fire', href: '/?sort=recommended' },
    { id: 'latest', label: '最新', icon: 'time', href: '/?sort=latest' }
  ];

  var CATS = [
    { label: '创作与作品', href: '/forum/category/creative-works' },
    { label: '学习与技术', href: '/forum/category/learning-technology' },
    { label: '你问我答', href: '/forum/category/q-and-a' },
    { label: '活动与赛事', href: '/forum/category/events-competitions' },
    { label: '兴趣广场', href: '/forum/category/interest-plaza' }
  ];

  var host = null, root = null, dock = null, fly = null;
  var state = 'tucked';
  var lastMove = 0;
  var routeTimer = null;
  var flyTimer = null;

  function svg(name, fill) {
    var pair = ICO[name] || ICO.home;
    var body = fill ? pair.f : pair.l;
    var el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 24 24');
    el.setAttribute('fill', 'currentColor');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = body;
    return el;
  }

  function isDark() {
    var d = document.documentElement;
    if (!d) return false;
    if (d.classList.contains('dark')) return true;
    if (d.classList.contains('light')) return false;
    var t = d.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    try {
      var pref = localStorage.getItem('pickcat-theme');
      if (pref === 'dark') return true;
      if (pref === 'light') return false;
    } catch (e) {}
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
  }

  function isHome() {
    return location.pathname === '/';
  }

  function sortOf() {
    try { return new URLSearchParams(location.search).get('sort') || ''; } catch (e) { return ''; }
  }

  function activeId() {
    var p = location.pathname;
    if (p === '/') {
      var s = sortOf();
      if (s === 'following') return 'following';
      if (s === 'latest') return 'latest';
      if (s === 'recommended') return 'recommended';
      return 'home';
    }
    if (p.indexOf('/works') === 0) return 'works';
    if (p.indexOf('/forum/editor') === 0) return 'create';
    if (p.indexOf('/forum/category/') === 0) return 'category';
    if (p.indexOf('/notifications') === 0) return 'notice';
    return '';
  }

  function setState(next) {
    if (!dock || state === next) return;
    state = next;
    dock.setAttribute('data-state', next);
  }

  function evaluate(px, py) {
    if (!dock) return;
    if (state === 'open') {
      var r = dock.getBoundingClientRect();
      var dx = px < r.left ? r.left - px : (px > r.right ? px - r.right : 0);
      var dy = py < r.top ? r.top - py : (py > r.bottom ? py - r.bottom : 0);
      if (Math.max(dx, dy) > 120) setState('peek');
      return;
    }
    var rect = dock.getBoundingClientRect();
    var dx2 = px < rect.left ? rect.left - px : (px > rect.right ? px - rect.right : 0);
    var dy2 = py < rect.top ? rect.top - py : (py > rect.bottom ? py - rect.bottom : 0);
    var d = Math.max(dx2, dy2);
    if (d <= 8) setState('open');
    else if (d <= 110) setState('peek');
    else setState('tucked');
  }

  function onMove(ev) {
    var now = Date.now();
    if (now - lastMove < 40) return;
    lastMove = now;
    evaluate(ev.clientX, ev.clientY);
  }

  function openFly(anchor) {
    if (!fly) return;
    if (flyTimer) { clearTimeout(flyTimer); flyTimer = null; }
    var r = anchor.getBoundingClientRect();
    fly.style.visibility = 'hidden';
    fly.classList.add('open');
    var fr = fly.getBoundingClientRect();
    var top = Math.min(Math.max(8, r.top + r.height / 2 - fr.height / 2), innerHeight - fr.height - 8);
    fly.style.top = top + 'px';
    fly.style.left = Math.max(8, r.left - fr.width - 10) + 'px';
    fly.style.visibility = '';
    paintFly();
  }

  function closeFly() {
    if (fly) fly.classList.remove('open');
  }

  function paintFly() {
    if (!fly) return;
    var p = location.pathname;
    var links = fly.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) {
      links[i].classList.toggle('on', links[i].getAttribute('href') === p);
    }
  }

  function makeItem(cfg) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'item' + (cfg.brand ? ' brand' : '');
    b.title = cfg.label;
    b.setAttribute('aria-label', cfg.label);
    b.setAttribute('data-id', cfg.id);
    var line = svg(cfg.icon, false);
    line.classList.add('ico-l');
    b.appendChild(line);
    var solid = svg(cfg.icon, true);
    solid.classList.add('ico-f');
    b.appendChild(solid);
    var t = document.createElement('span');
    t.className = 'txt';
    t.textContent = cfg.label;
    b.appendChild(t);

    if (cfg.children) {
      b.addEventListener('mouseenter', function () { openFly(b); });
      b.addEventListener('mouseleave', function () {
        flyTimer = setTimeout(closeFly, 160);
      });
      b.addEventListener('click', function () { openFly(b); });
    } else if (cfg.href) {
      b.addEventListener('click', function () {
        if (cfg.href === location.pathname + location.search) return;
        location.assign(cfg.href);
      });
    } else if (cfg.action) {
      b.addEventListener('click', cfg.action);
    }
    return b;
  }

  function build() {
    if (host) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147482000;';
    root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var style = document.createElement('style');
    style.textContent = CSS;
    root.appendChild(style);

    dock = document.createElement('nav');
    dock.className = 'dock';
    dock.setAttribute('data-state', 'tucked');
    dock.setAttribute('aria-label', '站点导航');

    FEED.forEach(function (it) { dock.appendChild(makeItem(it)); });
    dock.appendChild(makeItem({ id: 'works', label: '作品', icon: 'video', href: '/works' }));
    dock.appendChild(makeItem({ id: 'category', label: '分区', icon: 'grid', children: CATS }));
    dock.appendChild(makeItem({ id: 'create', label: '创作', icon: 'plus', href: '/forum/editor?type=create', brand: true }));
    dock.appendChild(makeItem({ id: 'notice', label: '消息', icon: 'bell', href: '/notifications' }));

    var sep = document.createElement('div');
    sep.className = 'sep';
    dock.appendChild(sep);

    dock.appendChild(makeItem({
      id: 'theme', label: '明暗', icon: 'moon',
      action: function () {
        if (window.__pickcatDock && typeof window.__pickcatDock.toggleTheme === 'function') window.__pickcatDock.toggleTheme();
      }
    }));
    dock.appendChild(makeItem({
      id: 'settings', label: '设置', icon: 'gear',
      action: function () {
        if (window.__pickcatDock && typeof window.__pickcatDock.openSettings === 'function') window.__pickcatDock.openSettings();
      }
    }));

    root.appendChild(dock);

    fly = document.createElement('div');
    fly.className = 'fly';
    CATS.forEach(function (c) {
      var a = document.createElement('a');
      a.href = c.href;
      a.textContent = c.label;
      fly.appendChild(a);
    });
    fly.addEventListener('mouseenter', function () {
      if (flyTimer) { clearTimeout(flyTimer); flyTimer = null; }
    });
    fly.addEventListener('mouseleave', function () { closeFly(); });
    root.appendChild(fly);

    (document.body || document.documentElement).appendChild(host);
    paint();
  }

  function destroy() {
    closeFly();
    if (host && host.parentNode) host.parentNode.removeChild(host);
    host = null; root = null; dock = null; fly = null;
    state = 'tucked';
  }

  function paint() {
    if (!dock) return;
    var dark = isDark();
    dock.setAttribute('data-dark', dark ? '1' : '0');
    var act = activeId();
    var items = dock.querySelectorAll('.item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('on', items[i].getAttribute('data-id') === act);
    }
    paintFly();
  }

  function sync() {
    var home = isHome();
    if (!home) { destroy(); return; }
    build();
    paint();
  }

  var lastHref = location.href;
  function watchRoute() {
    if (location.href !== lastHref) {
      lastHref = location.href;
      sync();
    }
  }

  function start() {
    sync();
    if (!routeTimer) routeTimer = setInterval(watchRoute, 800);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', function () { if (fly) closeFly(); });
    document.addEventListener('mouseleave', function () { setState('tucked'); });
    window.addEventListener('blur', function () { setState('tucked'); });
    /* 站点切明暗时要跟着换配色（类名变了不会触发任何我们的事件） */
    try {
      var mo = new MutationObserver(function () { paint(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
