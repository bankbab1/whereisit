import { createContext, useContext } from 'react'

export const thai = {
  'Close': 'ปิด',
  'Back to box': 'กลับไปที่กล่อง',
  'Language': 'ภาษา',
  'Box name': 'ชื่อกล่อง',
  'Enter a box name.': 'กรุณากรอกชื่อกล่อง',
  'e.g. Weekend gear': 'เช่น อุปกรณ์ไปเที่ยว',
  'Location': 'ตำแหน่งที่เก็บ',
  'e.g. Hall closet · Top shelf': 'เช่น ตู้หน้าบ้าน · ชั้นบน',
  'Category': 'หมวดหมู่',
  'Contents': 'ของในกล่อง',
  'One item per line': 'พิมพ์หนึ่งรายการต่อบรรทัด',
  'Camping lantern\nPicnic blanket': 'โคมไฟแคมปิง\nผ้าปูปิกนิก',
  'Delete box': 'ลบกล่อง',
  'Save box': 'บันทึกกล่อง',
  'Use camera': 'เปิดกล้อง',
  'Stop camera': 'ปิดกล้อง',
  'Choose QR image': 'เลือกรูป QR',
  'Label serial or link': 'รหัสบนป้ายหรือลิงก์',
  'e.g. DEMO01': 'เช่น DEMO01',
  'Open label': 'เปิดป้าย',
  'Camera unavailable. Enter the label serial or choose a QR image.': 'เปิดกล้องไม่ได้ ลองกรอกรหัสบนป้ายหรือเลือกรูป QR',
  'Enter a valid serial or scan a What is it label.': 'กรอกรหัสที่ถูกต้องหรือสแกนป้ายของ What is it?',
  'That image could not be read.': 'อ่านรูปนี้ไม่ได้',
  'Could not generate this QR code.': 'สร้าง QR ไม่สำเร็จ',
  'This QR opens the box on a browser that has its inventory. Use Inventory backup to transfer it to another device.': 'QR นี้เปิดข้อมูลกล่องที่บันทึกไว้ในเบราว์เซอร์ หากต้องการใช้บนเครื่องอื่น ให้ย้ายข้อมูลด้วยไฟล์สำรอง',
  'Download PNG': 'ดาวน์โหลด PNG',
  'Print label': 'พิมพ์ป้าย',
  'Copy link': 'คัดลอกลิงก์',
  'Link copied.': 'คัดลอกลิงก์แล้ว',
  'Could not save to this browser. Check available storage and try again.': 'บันทึกข้อมูลไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์แล้วลองอีกครั้ง',
  'Inventory backup': 'สำรองข้อมูล',
  'Find what’s in the box': 'หาของในกล่อง',
  'Label your boxes, save what’s inside, and find it all with a scan.': 'บันทึกว่ากล่องไหนเก็บอะไร แล้วสแกนป้าย QR เพื่อดูของข้างใน',
  'Add a box': 'เพิ่มกล่อง',
  'Scan a label': 'สแกนป้าย',
  'Inventory': 'รายการกล่อง',
  'Your boxes': 'กล่องของคุณ',
  'Search inventory': 'ค้นหาของในกล่อง',
  'Search boxes, items, or locations…': 'ค้นหากล่อง สิ่งของ หรือตำแหน่ง…',
  'Clear search': 'ล้างการค้นหา',
  'Filter by category': 'กรองตามหมวดหมู่',
  'All categories': 'ทุกหมวดหมู่',
  'QR label': 'ป้าย QR',
  'No location added': 'ยังไม่ได้ระบุตำแหน่ง',
  'No matching boxes': 'ไม่พบกล่องที่ตรงกับการค้นหา',
  'Your inventory is empty': 'ยังไม่มีกล่อง',
  'Try another search or category.': 'ลองเปลี่ยนคำค้นหาหรือหมวดหมู่',
  'Add a box to start labeling your storage.': 'เพิ่มกล่องแรกเพื่อบันทึกของและสร้างป้าย QR',
  'Inventory is saved in this browser.': 'ข้อมูลกล่องบันทึกอยู่ในเบราว์เซอร์นี้',
  'Export your boxes as a JSON file. Import it on another device to use the same QR labels. Boxes with matching serials will use the imported details.': 'ส่งออกรายการกล่องเป็นไฟล์ JSON แล้วนำเข้าในเครื่องอื่นเพื่อใช้ป้าย QR เดิม หากรหัสกล่องตรงกัน ระบบจะใช้ข้อมูลจากไฟล์ที่นำเข้า',
  'Export backup': 'ส่งออกไฟล์สำรอง',
  'Import backup': 'นำเข้าไฟล์สำรอง',
  'Inventory imported.': 'นำเข้าข้อมูลแล้ว',
  'This file is not valid JSON.': 'ไฟล์นี้ไม่ใช่ JSON ที่ถูกต้อง',
  'Choose an inventory backup in JSON format.': 'เลือกไฟล์สำรองข้อมูลรูปแบบ JSON',
  'This file contains an invalid box or a duplicate label.': 'ไฟล์นี้มีข้อมูลกล่องไม่ถูกต้องหรือมีรหัสป้ายซ้ำ',
  'Edit box': 'แก้ไขกล่อง',
  'Claim label': 'ผูกป้ายกับกล่อง',
  'Associate this label with a new box.': 'เพิ่มกล่องใหม่และผูกกับรหัสป้ายนี้',
  'Delete this box and its contents from your inventory?': 'ต้องการลบกล่องและรายการของในกล่องนี้หรือไม่?',
  'Label not in this inventory': 'ยังไม่มีป้ายนี้ในรายการ',
  'No items added yet.': 'ยังไม่มีรายการของในกล่อง',
  'This label is new to this browser. Create a box for it or import a backup.': 'ยังไม่มีป้ายนี้ในเบราว์เซอร์นี้ เพิ่มกล่องสำหรับป้ายนี้หรือนำเข้าไฟล์สำรอง',
  'Home': 'ของใช้ในบ้าน',
  'Tech': 'อุปกรณ์ไอที',
  'Seasonal': 'ของตามเทศกาล',
  'Hobbies': 'งานอดิเรก',
  'Documents': 'เอกสาร',
  'Other': 'อื่น ๆ',
} as const

export type Language = 'th' | 'en'
export type Message = keyof typeof thai
export const LanguageContext = createContext<Language>('en')

export function useCopy() {
  const lang = useContext(LanguageContext)
  return {
    lang,
    t: (message: Message) => lang === 'th' ? thai[message] : message,
    count: (quantity: number, noun: 'box' | 'item') => {
      if (lang === 'th') return quantity + (noun === 'box' ? ' กล่อง' : ' รายการ')
      return quantity + ' ' + (quantity === 1 ? noun : noun === 'box' ? 'boxes' : 'items')
    },
  }
}

export function savedLanguage(): Language {
  try {
    const saved = localStorage.getItem('what-is-it-language')
    if (saved === 'th' || saved === 'en') return saved
  } catch { /* The language can still be changed for this session. */ }
  return navigator.language.toLowerCase().startsWith('th') ? 'th' : 'en'
}
