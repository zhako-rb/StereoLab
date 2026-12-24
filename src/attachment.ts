// Accepted educational file types. Direct executable extensions and explicit macro-enabled extensions are not accepted.
export const TASK_BUCKET='stereolab-task-files';
export const TASK_FILE_LIMIT=20*1024*1024;
export const TASK_FILE_TYPES:Record<string,{mime:string;preview:'html'|'pdf'|'image'|'text'|'download'}>={
 html:{mime:'text/html',preview:'html'}, htm:{mime:'text/html',preview:'html'},
 pdf:{mime:'application/pdf',preview:'pdf'},
 png:{mime:'image/png',preview:'image'}, jpg:{mime:'image/jpeg',preview:'image'}, jpeg:{mime:'image/jpeg',preview:'image'}, webp:{mime:'image/webp',preview:'image'}, gif:{mime:'image/gif',preview:'image'},
 docx:{mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',preview:'download'}, doc:{mime:'application/msword',preview:'download'},
 pptx:{mime:'application/vnd.openxmlformats-officedocument.presentationml.presentation',preview:'download'}, ppt:{mime:'application/vnd.ms-powerpoint',preview:'download'},
 xlsx:{mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',preview:'download'}, xls:{mime:'application/vnd.ms-excel',preview:'download'},
 ggb:{mime:'application/octet-stream',preview:'download'}, zip:{mime:'application/zip',preview:'download'},
 txt:{mime:'text/plain',preview:'text'}, twee:{mime:'text/plain',preview:'download'}
};
export const TASK_FILE_ACCEPT=Object.keys(TASK_FILE_TYPES).map(e=>'.'+e).join(',');
export type Attachment={path:string;name:string;size:number;mime:string};
export function extension(name:string){return name.includes('.')?name.split('.').pop()?.toLowerCase()||'':'';}
export function fileType(name:string){const ext=extension(name);return Object.hasOwn(TASK_FILE_TYPES,ext)?TASK_FILE_TYPES[ext]:null;}
export function validateTaskFile(file:File){
 const type=fileType(file.name);if(!type)throw Error('Бұл файл түрі қолдау таппайды.');
 if(file.size===0||file.size>TASK_FILE_LIMIT)throw Error('Файл бос немесе көлемі 20 МБ-тан асады.');
 if(file.name.length>180)throw Error('Файл атауы 180 таңбадан аспауы керек.');
 return type;
}
export function fileSize(n:number){return n<1024?`${n} Б`:n<1024*1024?`${(n/1024).toFixed(1)} КБ`:`${(n/(1024*1024)).toFixed(1)} МБ`;}
