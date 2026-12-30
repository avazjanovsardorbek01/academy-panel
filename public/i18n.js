/* Переключатель языков кабинета NextCode LMS: русский / кыргызча / oʻzbekcha.
   Интерфейс написан по-русски; здесь он переводится «на лету»: точные фразы, шаблоны с {} и числительные.
   Тексты, которые вводят преподаватели и ученики (названия уроков, ответы, комментарии), не переводятся. */
(() => {
  'use strict';
  const LANGS = { ru: 'RU', ky: 'KY', uz: 'UZ' };
  const LOCALE = { ru: 'ru-RU', ky: 'ky-KG', uz: 'uz-UZ' };
  const KEY = 'nc_lang';

  /* ---- словарь: [русский, кыргызча, oʻzbekcha]; {} — любое значение, в переводе {1}, {2} … ---- */
  const D = [
    // вход и каркас
    ['Загрузка…', 'Жүктөлүүдө…', 'Yuklanmoqda…'],
    ['Вход', 'Кирүү', 'Kirish'],
    ['Войти', 'Кирүү', 'Kirish'],
    ['Логин', 'Логин', 'Login'],
    ['Пароль', 'Сыр сөз', 'Parol'],
    ['Логин и пароль выдаёт администратор академии', 'Логин жана сыр сөздү академиянын администратору берет', 'Login va parolni akademiya administratori beradi'],
    ['Вы администратор?', 'Сиз администраторсузбу?', 'Siz administratormisiz?'],
    ['Войти в панель управления', 'Башкаруу панелине кирүү', 'Boshqaruv paneliga kirish'],
    ['Учись, делай проекты, расти вместе с NextCode', 'NextCode менен окуп, долбоорлорду жасап, өсүп чыккыла', 'NextCode bilan o‘qing, loyihalar yarating, birga o‘sing'],
    ['Уроки, домашние задания и тесты в одном месте: преподаватель выкладывает материалы, ты сдаёшь работы и видишь свой прогресс.', 'Сабактар, үй тапшырмалары жана тесттер бир жерде: окутуучу материалдарды жайгаштырат, сен ишти тапшырып, өз жетишкендигиңди көрөсүң.', 'Darslar, uy vazifalari va testlar bir joyda: o‘qituvchi materiallarni joylaydi, siz ishlarni topshirasiz va o‘z natijangizni ko‘rasiz.'],
    ['Уроки и видео от преподавателя', 'Окутуучунун сабактары жана видеолору', 'O‘qituvchining darslari va videolari'],
    ['Домашние задания с комментариями', 'Комментарийлери бар үй тапшырмалары', 'Izohli uy vazifalari'],
    ['Тесты и оценки в личном кабинете', 'Жеке кабинеттеги тесттер жана баалар', 'Shaxsiy kabinetdagi testlar va baholar'],
    ['Мои группы', 'Менин топторум', 'Mening guruhlarim'],
    ['Мои курсы', 'Менин курстарым', 'Mening kurslarim'],
    ['Оценки', 'Баалар', 'Baholar'],
    ['Преподаватель', 'Окутуучу', 'O‘qituvchi'],
    ['Ученик', 'Окуучу', 'O‘quvchi'],
    ['Сменить пароль', 'Сыр сөздү өзгөртүү', 'Parolni o‘zgartirish'],
    ['Выйти', 'Чыгуу', 'Chiqish'],
    ['Кабинет', 'Кабинет', 'Kabinet'],
    ['Вход — NextCode', 'Кирүү — NextCode', 'Kirish — NextCode'],
    ['NextCode — учебная платформа', 'NextCode — окуу платформасы', 'NextCode — o‘quv platformasi'],
    ['Смена пароля', 'Сыр сөздү алмаштыруу', 'Parolni almashtirish'],
    ['Текущий пароль', 'Азыркы сыр сөз', 'Joriy parol'],
    ['Новый пароль', 'Жаңы сыр сөз', 'Yangi parol'],
    ['Минимум 6 символов', 'Кеминде 6 белги', 'Kamida 6 ta belgi'],
    ['Пароль изменён', 'Сыр сөз өзгөртүлдү', 'Parol o‘zgartirildi'],
    ['Отмена', 'Жокко чыгаруу', 'Bekor qilish'],
    ['Сохранить', 'Сактоо', 'Saqlash'],
    ['Удалить', 'Өчүрүү', 'O‘chirish'],
    ['Изменить', 'Өзгөртүү', 'O‘zgartirish'],
    ['Повторить', 'Кайра аракет кылуу', 'Qayta urinish'],
    ['На главную', 'Башкы бетке', 'Bosh sahifaga'],
    ['Не удалось загрузить', 'Жүктөлгөн жок', 'Yuklab bo‘lmadi'],
    ['Ошибка', 'Ката', 'Xatolik'],
    ['Ошибка запроса', 'Суроо катасы', 'So‘rovda xatolik'],
    ['Нет связи с сервером. Проверьте интернет', 'Сервер менен байланыш жок. Интернетти текшериңиз', 'Server bilan aloqa yo‘q. Internetni tekshiring'],
    ['Сессия истекла. Войдите снова', 'Сессия бүттү. Кайра кириңиз', 'Seans tugadi. Qaytadan kiring'],
    ['Сессия недействительна. Войдите снова', 'Сессия жараксыз. Кайра кириңиз', 'Seans yaroqsiz. Qaytadan kiring'],
    // преподаватель: группы
    ['Выберите группу, чтобы добавить уроки, задания и тесты', 'Сабак, тапшырма жана тест кошуу үчүн топту тандаңыз', 'Dars, topshiriq va test qo‘shish uchun guruhni tanlang'],
    ['Закрыта', 'Жабылган', 'Yopilgan'],
    ['Проверить: {}', 'Текшерүү: {1}', 'Tekshirish: {1}'],
    ['Курс', 'Курс', 'Kurs'],
    ['Групп пока нет', 'Азырынча топтор жок', 'Hozircha guruhlar yo‘q'],
    ['Администратор назначит вас преподавателем группы. После этого она появится здесь.', 'Администратор сизди топко окутуучу кылып дайындайт. Андан кийин ал ушул жерде пайда болот.', 'Administrator sizni guruh o‘qituvchisi qilib tayinlaydi. Shundan so‘ng u shu yerda paydo bo‘ladi.'],
    ['{} ученик', '{1} окуучу', '{1} o‘quvchi'],
    ['{} урок', '{1} сабак', '{1} dars'],
    ['{} ссылка', '{1} шилтеме', '{1} havola'],
    ['{} вопрос', '{1} суроо', '{1} savol'],
    ['{} балл', '{1} балл', '{1} ball'],
    ['{} пропуск', '{1} калтыруу', '{1} dars qoldirish'],
    ['уроков опубликовано', 'сабак жарыяланган', 'dars e’lon qilingan'],
    ['работ ждут проверки', 'иш текшерүүнү күтүүдө', 'ish tekshiruvni kutmoqda'],
    ['ученик', 'окуучу', 'o‘quvchi'],
    ['ученика', 'окуучу', 'o‘quvchi'],
    ['учеников', 'окуучу', 'o‘quvchi'],
    ['Название | https://…', 'Аталышы | https://…', 'Nomi | https://…'],
    ['Уроки', 'Сабактар', 'Darslar'],
    ['Задания', 'Тапшырмалар', 'Topshiriqlar'],
    ['Тесты', 'Тесттер', 'Testlar'],
    ['Журнал', 'Журнал', 'Jurnal'],
    ['Новый урок', 'Жаңы сабак', 'Yangi dars'],
    ['Новое задание', 'Жаңы тапшырма', 'Yangi topshiriq'],
    ['Новый тест', 'Жаңы тест', 'Yangi test'],
    ['Опубликован', 'Жарыяланган', 'E’lon qilingan'],
    ['Черновик', 'Долбоор', 'Qoralama'],
    ['Видео', 'Видео', 'Video'],
    ['текст {} симв.', 'текст {1} белги', 'matn {1} belgi'],
    ['текст {} тыс. симв.', 'текст {1} миң белги', 'matn {1} ming belgi'],
    ['без текста', 'тексти жок', 'matnsiz'],
    ['Выше', 'Жогору', 'Yuqoriga'],
    ['Ниже', 'Төмөн', 'Pastga'],
    ['Скрыть', 'Жашыруу', 'Yashirish'],
    ['Опубликовать', 'Жарыялоо', 'E’lon qilish'],
    ['Изменить урок', 'Сабакты өзгөртүү', 'Darsni o‘zgartirish'],
    ['Удалить урок', 'Сабакты өчүрүү', 'Darsni o‘chirish'],
    ['Изменить задание', 'Тапшырманы өзгөртүү', 'Topshiriqni o‘zgartirish'],
    ['Удалить задание', 'Тапшырманы өчүрүү', 'Topshiriqni o‘chirish'],
    ['Изменить тест', 'Тестти өзгөртүү', 'Testni o‘zgartirish'],
    ['Удалить тест', 'Тестти өчүрүү', 'Testni o‘chirish'],
    ['Уроков пока нет', 'Азырынча сабактар жок', 'Hozircha darslar yo‘q'],
    ['Добавьте первый урок: текст, видео с YouTube и полезные ссылки. Ученики увидят его после публикации.', 'Биринчи сабакты кошуңуз: текст, YouTube видеосу жана пайдалуу шилтемелер. Окуучулар аны жарыялангандан кийин көрөт.', 'Birinchi darsni qo‘shing: matn, YouTube videosi va foydali havolalar. O‘quvchilar uni e’lon qilingandan so‘ng ko‘radi.'],
    ['Заданий пока нет', 'Азырынча тапшырмалар жок', 'Hozircha topshiriqlar yo‘q'],
    ['Создайте домашнее задание: ученики сдадут ответ или ссылку на работу, а вы поставите оценку.', 'Үй тапшырмасын түзүңүз: окуучулар жооп же иштин шилтемесин тапшырат, сиз баа коёсуз.', 'Uy vazifasini yarating: o‘quvchilar javob yoki ish havolasini topshiradi, siz baho qo‘yasiz.'],
    ['Тестов пока нет', 'Азырынча тесттер жок', 'Hozircha testlar yo‘q'],
    ['Тест с вариантами ответов проверяется автоматически, ученик сразу видит результат.', 'Жооп варианттары бар тест автоматтык түрдө текшерилет, окуучу жыйынтыкты дароо көрөт.', 'Javob variantli test avtomatik tekshiriladi, o‘quvchi natijani darhol ko‘radi.'],
    ['Сдали {} из {}', '{2} окуучудан {1} тапшырды', '{2} tadan {1} nafari topshirdi'],
    ['оценено {}', 'бааланган: {1}', 'baholangan: {1}'],
    ['максимум {}', 'максимум {1}', 'maksimum {1}'],
    ['срок {}', 'мөөнөтү {1}', 'muddati {1}'],
    ['Работы', 'Иштер', 'Ishlar'],
    ['{} вопрос · прошли {} из {}', '{1} суроо · {3} окуучудан {2} өттү', '{1} savol · {3} tadan {2} nafari topshirdi'],
    ['прошли {} из {}', '{2} окуучудан {1} өттү', '{2} tadan {1} nafari topshirdi'],
    ['Результаты', 'Жыйынтыктар', 'Natijalar'],
    // журнал
    ['В группе нет учеников', 'Топто окуучулар жок', 'Guruhda o‘quvchilar yo‘q'],
    ['Ученики появятся здесь после зачисления администратором.', 'Администратор окуучуларды кошкондон кийин алар ушул жерде пайда болот.', 'Administrator o‘quvchilarni qo‘shgandan so‘ng ular shu yerda paydo bo‘ladi.'],
    ['Посещ.', 'Катыш.', 'Davomat'],
    ['Пройдено уроков', 'Өтүлгөн сабактар', 'O‘tilgan darslar'],
    ['Посещаемость', 'Катышуу', 'Davomat'],
    ['Тест: {}', 'Тест: {1}', 'Test: {1}'],
    ['Был {}, опоздал {}, не был {}', 'Келди: {1}, кечикти: {2}, келген жок: {3}', 'Keldi: {1}, kechikdi: {2}, kelmadi: {3}'],
    ['Возвращено на доработку', 'Кайра оңдоого кайтарылды', 'Qayta ishlashga qaytarildi'],
    ['Ждёт проверки', 'Текшерүүнү күтүүдө', 'Tekshiruvni kutmoqda'],
    ['● — работа ждёт проверки, ↩ — возвращена на доработку. Уроки считаются от опубликованных ({}).', '● — иш текшерүүнү күтүүдө, ↩ — кайра оңдоого кайтарылды. Сабактар жарыялангандардан эсептелет ({1}).', '● — ish tekshiruvni kutmoqda, ↩ — qayta ishlashga qaytarilgan. Darslar e’lon qilinganlardan hisoblanadi ({1}).'],
    // работы
    ['Не сдал', 'Тапшырган жок', 'Topshirmagan'],
    ['Оценено', 'Бааланды', 'Baholandi'],
    ['На доработке', 'Оңдоодо', 'Qayta ishlashda'],
    ['сдано {}', 'тапшырылды {1}', 'topshirildi {1}'],
    ['Оценка (0–{})', 'Баа (0–{1})', 'Baho (0–{1})'],
    ['Комментарий ученику', 'Окуучуга комментарий', 'O‘quvchiga izoh'],
    ['Изменить оценку', 'Бааны өзгөртүү', 'Bahoni o‘zgartirish'],
    ['Поставить оценку', 'Баа коюу', 'Baho qo‘yish'],
    ['Вернуть на доработку', 'Оңдоого кайтаруу', 'Qayta ishlashga qaytarish'],
    ['Максимум {} балл', 'Максимум {1} балл', 'Maksimum {1} ball'],
    ['срок сдачи {}', 'тапшыруу мөөнөтү {1}', 'topshirish muddati {1}'],
    ['черновик, ученикам не виден', 'долбоор, окуучуларга көрүнбөйт', 'qoralama, o‘quvchilarga ko‘rinmaydi'],
    ['Лучший результат каждого ученика', 'Ар бир окуучунун мыкты жыйынтыгы', 'Har bir o‘quvchining eng yaxshi natijasi'],
    ['Лучший результат', 'Мыкты жыйынтык', 'Eng yaxshi natija'],
    ['Попыток', 'Аракеттер', 'Urinishlar'],
    ['Последняя попытка', 'Акыркы аракет', 'Oxirgi urinish'],
    ['не проходил', 'өткөн жок', 'topshirmagan'],
    // редактор теста
    ['Редактирование теста', 'Тестти түзөтүү', 'Testni tahrirlash'],
    ['Один правильный ответ в каждом вопросе. Отметьте его кружком слева.', 'Ар бир суроодо бир гана туура жооп. Аны сол жактагы тегерек менен белгилеңиз.', 'Har bir savolda bitta to‘g‘ri javob. Uni chap tomondagi doira bilan belgilang.'],
    ['Сохранить тест', 'Тестти сактоо', 'Testni saqlash'],
    ['Название теста', 'Тесттин аталышы', 'Test nomi'],
    ['Например: Основы Arduino', 'Мисалы: Arduino негиздери', 'Masalan: Arduino asoslari'],
    ['Описание (необязательно)', 'Сүрөттөмө (милдеттүү эмес)', 'Tavsif (majburiy emas)'],
    ['Опубликовать (ученики увидят тест)', 'Жарыялоо (окуучулар тестти көрөт)', 'E’lon qilish (o‘quvchilar testni ko‘radi)'],
    ['Вопрос {}', 'Суроо {1}', '{1}-savol'],
    ['Удалить вопрос', 'Суроону өчүрүү', 'Savolni o‘chirish'],
    ['Текст вопроса', 'Суроонун тексти', 'Savol matni'],
    ['Правильный ответ', 'Туура жооп', 'To‘g‘ri javob'],
    ['Вариант {}', 'Вариант {1}', '{1}-variant'],
    ['Убрать вариант', 'Вариантты алып салуу', 'Variantni olib tashlash'],
    ['Вариант ответа', 'Жооп варианты', 'Javob varianti'],
    ['Добавить вопрос', 'Суроо кошуу', 'Savol qo‘shish'],
    // окна: урок, задание
    ['Новый урок', 'Жаңы сабак', 'Yangi dars'],
    ['Название урока', 'Сабактын аталышы', 'Dars nomi'],
    ['Например: Знакомство с Arduino', 'Мисалы: Arduino менен таанышуу', 'Masalan: Arduino bilan tanishuv'],
    ['Текст урока', 'Сабактын тексти', 'Dars matni'],
    ['Объясните тему…', 'Теманы түшүндүрүңүз…', 'Mavzuni tushuntiring…'],
    ['Оформление: ## заголовок, **жирный**, `код`, «- » для списка, ``` для блока кода. Ссылки подчёркиваются сами.', 'Жасалгалоо: ## башкы сөз, **калың**, `код`, тизме үчүн «- », код блогу үчүн ```. Шилтемелер өзү белгиленет.', 'Bezash: ## sarlavha, **qalin**, `kod`, ro‘yxat uchun «- », kod bloki uchun ```. Havolalar o‘zi ajratiladi.'],
    ['Видео (ссылка на YouTube или другое)', 'Видео (YouTube же башка шилтеме)', 'Video (YouTube yoki boshqa havola)'],
    ['Полезные ссылки (по одной в строке)', 'Пайдалуу шилтемелер (ар бир саптан бирден)', 'Foydali havolalar (har qatorda bittadan)'],
    ['Формат: «Название | ссылка» или просто ссылка', 'Форматы: «Аталышы | шилтеме» же жөн эле шилтеме', 'Format: «Nomi | havola» yoki shunchaki havola'],
    ['Опубликовать сразу (ученики увидят урок)', 'Дароо жарыялоо (окуучулар сабакты көрөт)', 'Darhol e’lon qilish (o‘quvchilar darsni ko‘radi)'],
    ['Название', 'Аталышы', 'Nomi'],
    ['Например: Мигающий светодиод', 'Мисалы: Жарк-журк этүүчү светодиод', 'Masalan: Miltillovchi yorug‘lik diodi'],
    ['Описание задания', 'Тапшырманын сүрөттөмөсү', 'Topshiriq tavsifi'],
    ['Что нужно сделать, как сдавать', 'Эмне кылуу керек, кантип тапшыруу керек', 'Nima qilish kerak, qanday topshirish kerak'],
    ['Срок сдачи', 'Тапшыруу мөөнөтү', 'Topshirish muddati'],
    ['Максимальный балл', 'Максималдуу балл', 'Maksimal ball'],
    ['К уроку (необязательно)', 'Сабакка байлоо (милдеттүү эмес)', 'Darsga bog‘lash (majburiy emas)'],
    ['— не привязано —', '— байланышкан эмес —', '— bog‘lanmagan —'],
    ['Опубликовать (ученики увидят задание)', 'Жарыялоо (окуучулар тапшырманы көрөт)', 'E’lon qilish (o‘quvchilar topshiriqni ko‘radi)'],
    // уведомления и подтверждения
    ['Урок сохранён', 'Сабак сакталды', 'Dars saqlandi'],
    ['Задание сохранено', 'Тапшырма сакталды', 'Topshiriq saqlandi'],
    ['Урок удалён', 'Сабак өчүрүлдү', 'Dars o‘chirildi'],
    ['Задание удалено', 'Тапшырма өчүрүлдү', 'Topshiriq o‘chirildi'],
    ['Тест удалён', 'Тест өчүрүлдү', 'Test o‘chirildi'],
    ['Тест сохранён', 'Тест сакталды', 'Test saqlandi'],
    ['Урок скрыт от учеников', 'Сабак окуучулардан жашырылды', 'Dars o‘quvchilardan yashirildi'],
    ['Урок опубликован', 'Сабак жарыяланды', 'Dars e’lon qilindi'],
    ['Оценка сохранена', 'Баа сакталды', 'Baho saqlandi'],
    ['Работа возвращена на доработку', 'Иш кайра оңдоого кайтарылды', 'Ish qayta ishlashga qaytarildi'],
    ['Введите оценку', 'Баа киргизиңиз', 'Bahoni kiriting'],
    ['Работа отправлена на проверку', 'Иш текшерүүгө жөнөтүлдү', 'Ish tekshiruvga yuborildi'],
    ['Урок отмечен пройденным', 'Сабак өтүлдү деп белгиленди', 'Dars o‘tilgan deb belgilandi'],
    ['Отметка снята', 'Белги алынды', 'Belgi olib tashlandi'],
    ['Удалить урок?', 'Сабакты өчүрөсүзбү?', 'Darsni o‘chirasizmi?'],
    ['«{}» и отметки учеников о прохождении будут удалены.', '«{1}» жана окуучулардын өтүү белгилери өчүрүлөт.', '«{1}» va o‘quvchilarning o‘tish belgilari o‘chiriladi.'],
    ['Удалить задание?', 'Тапшырманы өчүрөсүзбү?', 'Topshiriqni o‘chirasizmi?'],
    ['«{}»: вместе с ним удалятся все сданные работы и оценки.', '«{1}»: аны менен бирге бардык тапшырылган иштер жана баалар өчүрүлөт.', '«{1}»: u bilan birga barcha topshirilgan ishlar va baholar o‘chiriladi.'],
    ['Удалить тест?', 'Тестти өчүрөсүзбү?', 'Testni o‘chirasizmi?'],
    ['«{}» и все результаты учеников будут удалены.', '«{1}» жана окуучулардын бардык жыйынтыктары өчүрүлөт.', '«{1}» va o‘quvchilarning barcha natijalari o‘chiriladi.'],
    ['Есть вопросы без ответа', 'Жообу жок суроолор бар', 'Javobsiz savollar bor'],
    ['Без ответа: {}. Они будут засчитаны как неверные. Завершить тест?', 'Жообу жок: {1}. Алар туура эмес деп эсептелет. Тестти аяктообызбы?', 'Javobsiz: {1}. Ular noto‘g‘ri deb hisoblanadi. Testni yakunlaysizmi?'],
    ['Завершить', 'Аяктоо', 'Yakunlash'],
    // ученик
    ['Привет, {}!', 'Салам, {1}!', 'Salom, {1}!'],
    ['Твои курсы, расписание и задания на ближайшее время', 'Сенин курстарың, жадыбалың жана жакынкы тапшырмаларың', 'Sizning kurslaringiz, jadvalingiz va yaqin topshiriqlaringiz'],
    ['Заданий: {}', 'Тапшырмалар: {1}', 'Topshiriqlar: {1}'],
    ['{} из {} урок', '{2} сабактан {1}', '{2} darsdan {1}'],
    ['Расписание на неделю', 'Жумалык жадыбал', 'Haftalik jadval'],
    ['Сегодня', 'Бүгүн', 'Bugun'],
    ['Завтра', 'Эртең', 'Ertaga'],
    ['На этой неделе занятий нет', 'Бул жумада сабак жок', 'Bu hafta mashg‘ulotlar yo‘q'],
    ['Нужно сдать', 'Тапшыруу керек', 'Topshirish kerak'],
    ['вернули на доработку', 'кайра оңдоого кайтарылды', 'qayta ishlashga qaytarildi'],
    ['Всё сдано', 'Баары тапшырылды', 'Hammasi topshirildi'],
    ['Новых заданий нет — отличная работа!', 'Жаңы тапшырмалар жок — эң сонун иш!', 'Yangi topshiriqlar yo‘q — ajoyib ish!'],
    ['Пока нет курсов', 'Азырынча курстар жок', 'Hozircha kurslar yo‘q'],
    ['Когда администратор зачислит вас в группу, курс появится здесь.', 'Администратор сизди топко кошкондо, курс ушул жерде пайда болот.', 'Administrator sizni guruhga qo‘shganda, kurs shu yerda paydo bo‘ladi.'],
    ['Просрочено · {}', 'Мөөнөтү өтүп кетти · {1}', 'Muddati o‘tgan · {1}'],
    ['Просрочено', 'Мөөнөтү өтүп кетти', 'Muddati o‘tgan'],
    ['Срок сдачи *', 'Тапшыруу мөөнөтү *', 'Topshirish muddati *'],
    ['Строгий дедлайн: после этой даты ученики не смогут сдать работу. Чтобы дать больше времени, продлите срок.', 'Катуу мөөнөт: бул датадан кийин окуучулар иш тапшыра алышпайт. Көбүрөөк убакыт берүү үчүн мөөнөттү узартыңыз.', 'Qat’iy muddat: shu sanadan keyin o‘quvchilar ishni topshira olmaydi. Ko‘proq vaqt berish uchun muddatni uzaytiring.'],
    ['Срок сдачи прошёл ({})', 'Тапшыруу мөөнөтү өттү ({1})', 'Topshirish muddati o‘tdi ({1})'],
    ['Приём работы закрыт. Если нужно сдать позже, напиши преподавателю.', 'Иш кабыл алуу жабылды. Кийинчерээк тапшыруу керек болсо, мугалимге жаз.', 'Ish qabul qilish yopildi. Keyinroq topshirish kerak bo‘lsa, ustozga yoz.'],
    ['Сдать до {} включительно', '{1} чейин (ошол күндү кошо) тапшыр', '{1} gacha (shu kun ham) topshir'],
    ['После срока отправить работу будет нельзя.', 'Мөөнөттөн кийин иш жиберүүгө болбойт.', 'Muddatdan keyin ishni yuborib bo‘lmaydi.'],
    ['Срок сдачи прошёл, приём работ закрыт. Если нужно сдать позже — напишите преподавателю', 'Тапшыруу мөөнөтү өттү, иштер кабыл алынбайт. Кийинчерээк тапшыруу керек болсо, мугалимге жазыңыз', 'Topshirish muddati o‘tdi, ishlar qabul qilinmaydi. Keyinroq topshirish kerak bo‘lsa, ustozga yozing'],
    ['В этой группе у каждого задания должен быть срок сдачи (дедлайн)', 'Бул топто ар бир тапшырманын тапшыруу мөөнөтү (дедлайн) болушу керек', 'Bu guruhda har bir topshiriqning topshirish muddati (deadline) bo‘lishi shart'],
    ['Сдать сегодня', 'Бүгүн тапшыруу', 'Bugun topshirish'],
    ['Сдать завтра', 'Эртең тапшыруу', 'Ertaga topshirish'],
    ['До {}', '{1} чейин', '{1} gacha'],
    ['Прогресс по урокам', 'Сабактар боюнча прогресс', 'Darslar bo‘yicha progress'],
    ['задание ждёт сдачи', 'тапшырма тапшырууну күтүүдө', 'topshiriq topshirishni kutmoqda'],
    ['задания ждут сдачи', 'тапшырма тапшырууну күтүүдө', 'topshiriq topshirishni kutmoqda'],
    ['заданий ждут сдачи', 'тапшырма тапшырууну күтүүдө', 'topshiriq topshirishni kutmoqda'],
    ['{} задание ждёт сдачи', '{1} тапшырма тапшырууну күтүүдө', '{1} ta topshiriq topshirishni kutmoqda'],
    ['{} задания ждут сдачи', '{1} тапшырма тапшырууну күтүүдө', '{1} ta topshiriq topshirishni kutmoqda'],
    ['{} заданий ждут сдачи', '{1} тапшырма тапшырууну күтүүдө', '{1} ta topshiriq topshirishni kutmoqda'],
    ['посещаемость', 'катышуу', 'davomat'],
    ['Есть видео', 'Видео бар', 'Video bor'],
    ['Текстовый урок', 'Текст сабак', 'Matnli dars'],
    ['пройден', 'өтүлгөн', 'o‘tilgan'],
    ['Лучший: {}/{}', 'Мыкты: {1}/{2}', 'Eng yaxshi: {1}/{2}'],
    ['Не проходили', 'Өтө элек', 'Topshirilmagan'],
    ['попыток: {}', 'аракет: {1}', 'urinishlar: {1}'],
    ['Пройти ещё раз', 'Дагы бир жолу өтүү', 'Yana bir bor topshirish'],
    ['Пройти тест', 'Тестти өтүү', 'Testni topshirish'],
    ['Преподаватель скоро добавит материалы.', 'Окутуучу жакында материалдарды кошот.', 'O‘qituvchi tez orada materiallarni qo‘shadi.'],
    ['Не сдано', 'Тапшырылган жок', 'Topshirilmagan'],
    ['Оценка {}/{}', 'Баа {1}/{2}', 'Baho {1}/{2}'],
    ['Нужно доработать', 'Оңдоо керек', 'Qayta ishlash kerak'],
    ['На проверке', 'Текшерүүдө', 'Tekshiruvda'],
    ['Твой ответ · {}', 'Сенин жообуң · {1}', 'Sizning javobingiz · {1}'],
    ['Комментарий преподавателя', 'Окутуучунун комментарийи', 'O‘qituvchi izohi'],
    ['Сдать работу', 'Ишти тапшыруу', 'Ishni topshirish'],
    ['Отправить исправленную работу', 'Оңдолгон ишти жөнөтүү', 'Tuzatilgan ishni yuborish'],
    ['Изменить ответ', 'Жоопту өзгөртүү', 'Javobni o‘zgartirish'],
    ['Урок не найден', 'Сабак табылган жок', 'Dars topilmadi'],
    ['Возможно, преподаватель скрыл его.', 'Окутуучу аны жашырып койгондур.', 'Ehtimol, o‘qituvchi uni yashirgan.'],
    ['К урокам', 'Сабактарга', 'Darslarga'],
    ['Урок {}', 'Сабак {1}', '{1}-dars'],
    ['Урок {} из {}', '{2} сабактан {1}-сабак', '{2} tadan {1}-dars'],
    ['Пройден — отменить', 'Өтүлдү — жокко чыгаруу', 'O‘tildi — bekor qilish'],
    ['Отметить пройденным', 'Өтүлдү деп белгилөө', 'O‘tilgan deb belgilash'],
    ['В этом уроке пока нет текста.', 'Бул сабакта азырынча текст жок.', 'Bu darsda hozircha matn yo‘q.'],
    ['Задание к уроку', 'Сабакка тапшырма', 'Darsga topshiriq'],
    ['Видео к уроку', 'Сабакка видео', 'Dars videosi'],
    ['Смотреть видео', 'Видеону көрүү', 'Videoni ko‘rish'],
    ['Выберите один ответ в каждом вопросе', 'Ар бир суроодо бир жоопту тандаңыз', 'Har bir savolda bitta javobni tanlang'],
    ['Завершить тест', 'Тестти аяктоо', 'Testni yakunlash'],
    ['Результат', 'Жыйынтык', 'Natija'],
    ['{} из {} правильный ответ', '{2} жооптун {1}и туура', '{2} javobdan {1} tasi to‘g‘ri'],
    ['Отличный результат!', 'Эң сонун жыйынтык!', 'Ajoyib natija!'],
    ['Неплохо, но есть что повторить.', 'Жаман эмес, бирок кайталоого тийиш нерселер бар.', 'Yomon emas, lekin takrorlash kerak bo‘lgan joylar bor.'],
    ['Загляни в уроки и попробуй ещё раз.', 'Сабактарды карап, дагы бир жолу аракет кыл.', 'Darslarni ko‘rib chiqing va yana urinib ko‘ring.'],
    ['К тестам', 'Тесттерге', 'Testlarga'],
    ['Разбор ответов', 'Жоопторду талдоо', 'Javoblar tahlili'],
    ['— твой ответ', '— сенин жообуң', '— sizning javobingiz'],
    ['Ответ не выбран', 'Жооп тандалган жок', 'Javob tanlanmagan'],
    ['Все проверенные работы, тесты и посещаемость', 'Бардык текшерилген иштер, тесттер жана катышуу', 'Barcha tekshirilgan ishlar, testlar va davomat'],
    ['средний балл за задания', 'тапшырмалар боюнча орточо балл', 'topshiriqlar bo‘yicha o‘rtacha ball'],
    ['заданий оценено', 'тапшырма бааланды', 'topshiriq baholandi'],
    ['посещаемость ({} пропуск)', 'катышуу ({1} калтыруу)', 'davomat ({1} ta qoldirilgan)'],
    ['Задание или тест', 'Тапшырма же тест', 'Topshiriq yoki test'],
    ['Статус', 'Статус', 'Holat'],
    ['Комментарий', 'Комментарий', 'Izoh'],
    ['Доработать', 'Оңдоо', 'Qayta ishlash'],
    ['Пройден', 'Өтүлгөн', 'Topshirilgan'],
    ['Заданий и тестов пока нет', 'Азырынча тапшырмалар жана тесттер жок', 'Hozircha topshiriq va testlar yo‘q'],
    ['Сдать работу', 'Ишти тапшыруу', 'Ishni topshirish'],
    ['Ответ', 'Жооп', 'Javob'],
    ['Опиши, что сделал, или вставь код', 'Эмне кылганыңды жаз же кодду жапшыр', 'Nima qilganingizni yozing yoki kodni qo‘ying'],
    ['Ссылка на работу (необязательно)', 'Ишке шилтеме (милдеттүү эмес)', 'Ishga havola (majburiy emas)'],
    ['Отправить', 'Жөнөтүү', 'Yuborish'],
    // сообщения сервера
    ['Неверный логин или пароль', 'Логин же сыр сөз туура эмес', 'Login yoki parol noto‘g‘ri'],
    ['Слишком много попыток входа. Попробуйте через 15 минут', 'Кирүү аракети өтө көп. 15 мүнөттөн кийин аракет кылыңыз', 'Kirishga urinishlar juda ko‘p. 15 daqiqadan so‘ng urinib ko‘ring'],
    ['Доступ закрыт. Обратитесь к администратору', 'Кирүү жабык. Администраторго кайрылыңыз', 'Kirish yopilgan. Administratorga murojaat qiling'],
    ['Требуется вход', 'Кирүү талап кылынат', 'Kirish talab qilinadi'],
    ['Нет доступа', 'Мүмкүнчүлүк жок', 'Ruxsat yo‘q'],
    ['Текущий пароль неверный', 'Азыркы сыр сөз туура эмес', 'Joriy parol noto‘g‘ri'],
    ['Пароль: минимум 6 символов', 'Сыр сөз: кеминде 6 белги', 'Parol: kamida 6 ta belgi'],
    ['Новый пароль: минимум 6 символов', 'Жаңы сыр сөз: кеминде 6 белги', 'Yangi parol: kamida 6 ta belgi'],
    ['Курс не найден', 'Курс табылган жок', 'Kurs topilmadi'],
    ['Не найдено', 'Табылган жок', 'Topilmadi'],
    ['Работа не найдена', 'Иш табылган жок', 'Ish topilmadi'],
    ['Урок не найден в этой группе', 'Бул топто сабак табылган жок', 'Bu guruhda dars topilmadi'],
    ['Напишите ответ или приложите ссылку на работу', 'Жооп жазыңыз же ишке шилтеме тиркеңиз', 'Javob yozing yoki ishga havola qo‘shing'],
    ['Напишите, что нужно исправить', 'Эмнени оңдоо керектигин жазыңыз', 'Nimani tuzatish kerakligini yozing'],
    ['Работа уже проверена, изменить её нельзя', 'Иш текшерилген, аны өзгөртүүгө болбойт', 'Ish tekshirilgan, uni o‘zgartirib bo‘lmaydi'],
    ['Нельзя поставить максимум ниже уже выставленных оценок', 'Максимумду коюлган баалардан төмөн кылууга болбойт', 'Maksimumni qo‘yilgan baholardan past qilib bo‘lmaydi'],
    ['В тесте пока нет вопросов', 'Тестте азырынча суроолор жок', 'Testda hozircha savollar yo‘q'],
    ['Добавьте хотя бы один вопрос', 'Жок дегенде бир суроо кошуңуз', 'Kamida bitta savol qo‘shing'],
    ['Не более 50 вопросов в тесте', 'Тестте 50 суроодон ашпашы керек', 'Testda 50 tadan ortiq savol bo‘lmasligi kerak'],
    ['Неверный формат ответов', 'Жооптордун форматы туура эмес', 'Javoblar formati noto‘g‘ri'],
    ['Ссылки: не более 10', 'Шилтемелер: 10дон ашпашы керек', 'Havolalar: 10 tadan oshmasligi kerak'],
    ['{}: обязательное поле', '{1}: милдеттүү талаа', '{1}: majburiy maydon'],
    ['{}: неверная ссылка', '{1}: шилтеме туура эмес', '{1}: havola noto‘g‘ri'],
    ['{}: ссылка должна начинаться с http:// или https://', '{1}: шилтеме http:// же https:// менен башталышы керек', '{1}: havola http:// yoki https:// bilan boshlanishi kerak'],
    ['{}: максимум {} символов', '{1}: максимум {2} белги', '{1}: maksimum {2} ta belgi'],
    ['{}: допустимо от {} до {}', '{1}: {2} жана {3} ортосунда болушу керек', '{1}: {2} dan {3} gacha bo‘lishi kerak'],
    ['{}: введите число', '{1}: сан киргизиңиз', '{1}: son kiriting'],
    ['{}: неверная дата', '{1}: күн туура эмес', '{1}: sana noto‘g‘ri'],
    ['Вопрос {}: добавьте варианты ответа', '{1}-суроо: жооп варианттарын кошуңуз', '{1}-savol: javob variantlarini qo‘shing'],
    ['Вопрос {}: от 2 до 6 вариантов ответа', '{1}-суроо: 2ден 6га чейин жооп варианты', '{1}-savol: 2 tadan 6 tagacha javob varianti'],
    ['Вопрос {}: варианты ответа не должны повторяться', '{1}-суроо: жооп варианттары кайталанбашы керек', '{1}-savol: javob variantlari takrorlanmasligi kerak'],
    ['Вопрос {}: введите текст', '{1}-суроо: текст киргизиңиз', '{1}-savol: matn kiriting'],
    // кабинет ученика 2.1: баллы, коины, рейтинг, магазин, редактор кода
    ["Курсы", "Курстар", "Kurslar"],
    ["Рейтинг", "Рейтинг", "Reyting"],
    ["Готов к новым урокам? Проходи уроки, сдавай задания и копи баллы — лучшие попадают в рейтинг.", "Жаңы сабактарга даярсыңбы? Сабактарды өт, тапшырмаларды тапшыр жана упай чогулт — мыктылар рейтингге чыгат.", "Yangi darslarga tayyormisan? Darslarni o‘t, topshiriqlarni topshir va ball to‘pla — eng yaxshilar reytingga kiradi."],
    ["баллов", "упай", "ball"],
    ["коинов", "койн", "koin"],
    ["в рейтинге", "рейтингде", "reytingda"],
    ["Свободный редактор кода", "Эркин код редактору", "Erkin kod muharriri"],
    ["Баллы", "Упайлар", "Ballar"],
    ["Коины", "Койндор", "Koinlar"],
    ["Корзина", "Себет", "Savat"],
    ["История начислений", "Эсептөөлөр тарыхы", "Hisoblashlar tarixi"],
    ["Профиль", "Профиль", "Profil"],
    ["Чем больше баллов за уроки, задания и тесты, тем выше место", "Сабактар, тапшырмалар жана тесттер үчүн канчалык көп упай алсаң, орун ошончолук жогору", "Dars, topshiriq va testlar uchun qancha ko‘p ball olsangiz, o‘rin shuncha yuqori"],
    ["филиал {}", "{1} филиалы", "{1} filiali"],
    ["Группа", "Топ", "Guruh"],
    ["Филиал", "Филиал", "Filial"],
    ["Все", "Баары", "Hammasi"],
    ["{} (ты)", "{1} (сен)", "{1} (sen)"],
    ["Меняй заработанные коины на призы. Заказ выдают в академии.", "Тапкан койндорду белектерге алмаштыр. Буйрутманы академияда беришет.", "Yig‘ilgan koinlarni sovg‘alarga almashtir. Buyurtma akademiyada beriladi."],
    ["В корзину", "Себетке", "Savatga"],
    ["Осталось: {}", "Калды: {1}", "Qoldi: {1}"],
    ["Нужно ещё {} коинов", "Дагы {1} койн керек", "Yana {1} koin kerak"],
    ["Назад", "Артка", "Orqaga"],
    ["Запустить", "Иштетүү", "Ishga tushirish"],
    ["Браузер", "Браузер", "Brauzer"],
    ["Компьютер", "Компьютер", "Kompyuter"],
    ["Планшет", "Планшет", "Planshet"],
    ["Телефон", "Телефон", "Telefon"],
    ["Вернуть исходный код файла", "Файлдын баштапкы кодун кайтаруу", "Faylning dastlabki kodini qaytarish"],
    ["Вернуть исходный код", "Баштапкы кодду кайтаруу", "Dastlabki kodni qaytarish"],
    ["Код", "Код", "Kod"],
    ["код", "код", "kod"],
    ["Обновить", "Жаңыртуу", "Yangilash"],
    ["Прогресс курса", "Курстун жүрүшү", "Kurs jarayoni"],
    ["Прогресс модуля", "Модулдун жүрүшү", "Modul jarayoni"],
    ["Редактор кода", "Код редактору", "Kod muharriri"],
    ["{} Урок", "{1}-сабак", "{1}-dars"],
    ["Практика", "Практика", "Amaliyot"],
    ["Тест", "Тест", "Test"],
    ["{} тест", "{1} тест", "{1} ta test"],
    ["{} задание", "{1} тапшырма", "{1} ta topshiriq"],
    ["Корзина пуста", "Себет бош", "Savat bo‘sh"],
    ["Добавь призы в CoinShop.", "CoinShop’тон белектерди кош.", "CoinShop’dan sovg‘alarni qo‘sh."],
    ["Закрыть", "Жабуу", "Yopish"],
    ["В магазин", "Дүкөнгө", "Do‘konga"],
    ["{} за шт.", "даанасы {1}", "dona narxi {1}"],
    ["Итого", "Жалпы", "Jami"],
    ["Твой баланс: {} коинов", "Балансың: {1} койн", "Balansing: {1} koin"],
    ["Оформить заказ", "Буйрутма берүү", "Buyurtma berish"],
    ["Меньше", "Азыраак", "Kamroq"],
    ["Больше", "Көбүрөөк", "Ko‘proq"],
    ["Оценка за задание", "Тапшырма үчүн баа", "Topshiriq uchun baho"],
    ["Пройден урок", "Сабак өтүлдү", "Dars o‘tildi"],
    ["Задание возвращено на доработку", "Тапшырма оңдоого кайтарылды", "Topshiriq qayta ishlashga qaytarildi"],
    ["Бонус от академии", "Академиядан бонус", "Akademiyadan bonus"],
    ["Корректировка", "Оңдоо", "Tuzatish"],
    ["Покупка в магазине", "Дүкөндөн сатып алуу", "Do‘kondan xarid"],
    ["Возврат коинов: заказ отменён", "Койндор кайтарылды: буйрутма жокко чыгарылды", "Koinlar qaytarildi: buyurtma bekor qilindi"],
    ["Начисление", "Эсептөө", "Hisoblash"],
    ["Язык", "Тил", "Til"],
    ["Продолжить", "Улантуу", "Davom etish"],
    ["Вперёд", "Алдыга", "Oldinga"],
    ["Показать задание", "Тапшырманы көрсөтүү", "Vazifani ko‘rish"],
    ["Нажми «Запустить», проверь результат справа, затем «Отправить».", "«Иштетүү» баскычын бас, жыйынтыкты оң жактан текшер, анан «Жөнөтүү» бас.", "«Ishga tushirish» tugmasini bos, natijani o‘ngdan tekshir, so‘ng «Yuborish»ni bos."],
    ["Пиши код во вкладках слева, результат появится справа. Когда всё готово, нажми «Отправить». Максимум за задание: {} балл.", "Кодду сол жактагы өтмөктөргө жаз, жыйынтык оң жакта чыгат. Даяр болгондо «Жөнөтүү» бас. Тапшырма үчүн максимум: {1} упай.", "Kodni chapdagi yorliqlarga yoz, natija o‘ngda chiqadi. Tayyor bo‘lgach «Yuborish»ni bos. Topshiriq uchun maksimum: {1} ball."],
    ["Вернуть исходный код?", "Баштапкы кодду кайтарасызбы?", "Dastlabki kodni qaytarasizmi?"],
    ["Файл вернётся к заготовке от преподавателя, твои изменения в нём пропадут.", "Файл окутуучунун даярдаган түрүнө кайтат, сенин өзгөртүүлөрүң жок болот.", "Fayl o‘qituvchi tayyorlagan holatga qaytadi, sening o‘zgarishlaring yo‘qoladi."],
    ["Файл станет пустым.", "Файл бош болот.", "Fayl bo‘sh bo‘ladi."],
    ["Вернуть", "Кайтаруу", "Qaytarish"],
    ["до {}", "{1} чейин", "{1} gacha"],
    ["Оценка: {} из {}", "Баа: {1} / {2}", "Baho: {1} / {2}"],
    ["Вопрос {} из {}", "Суроо {1} / {2}", "Savol {1} / {2}"],
    ["Верно! Так держать.", "Туура! Ушинтип улант.", "To‘g‘ri! Shunday davom et."],
    ["Неверно. Правильный ответ: {}", "Туура эмес. Туура жооп: {1}", "Noto‘g‘ri. To‘g‘ri javob: {1}"],
    ["Сердечки: {}", "Жүрөктөр: {1}", "Yuraklar: {1}"],
    ["Сердечки закончились", "Жүрөктөр бүттү", "Yuraklar tugadi"],
    ["Ничего страшного: повтори материал и попробуй ещё раз. Баллы за тест начисляются только после его завершения.", "Эч нерсе эмес: материалды кайталап, дагы аракет кыл. Тест үчүн упайлар аны аягына чыгарганда гана эсептелет.", "Hechqisi yo‘q: materialni takrorlab, yana urinib ko‘r. Test uchun ballar faqat uni yakunlagandan keyin hisoblanadi."],
    ["Начать заново", "Кайра баштоо", "Qaytadan boshlash"],
    ["К курсу", "Курска", "Kursga"],
    ["Проверить", "Текшерүү", "Tekshirish"],
    ["Модуль (необязательно)", "Модуль (милдеттүү эмес)", "Modul (ixtiyoriy)"],
    ["Уроки с одним названием модуля ученик увидит в одной вкладке", "Модулунун аты бирдей сабактарды окуучу бир өтмөктө көрөт", "Modul nomi bir xil darslarni o‘quvchi bitta yorliqda ko‘radi"],
    ["Оформление: ## заголовок, **жирный**, `код`, «- » для списка, ``` для блока кода. Строка из трёх дефисов (---) делит урок на слайды.", "Жасалгалоо: ## башкы сап, **калың**, `код`, тизме үчүн «- », код блогу үчүн ```. Үч сызыктан (---) турган сап сабакты слайддарга бөлөт.", "Bezash: ## sarlavha, **qalin**, `kod`, ro‘yxat uchun «- », kod bloki uchun ```. Uchta chiziqdan (---) iborat qator darsni slaydlarga bo‘ladi."],
    ["Например: Основы HTML", "Мисалы: HTML негиздери", "Masalan: HTML asoslari"],
    ["Тип задания", "Тапшырманын түрү", "Topshiriq turi"],
    ["Ответ текстом или ссылкой", "Текст же шилтеме менен жооп", "Matn yoki havola bilan javob"],
    ["Код в редакторе (HTML, CSS, JS)", "Редактордогу код (HTML, CSS, JS)", "Muharrirdagi kod (HTML, CSS, JS)"],
    ["Заготовка, с которой ученик начнёт. Ученик пишет код в редакторе с живым просмотром и отправляет его на проверку.", "Окуучу баштай турган даярдык. Окуучу редакторго код жазып, түз көрүү менен текшерүүгө жөнөтөт.", "O‘quvchi boshlaydigan andoza. O‘quvchi muharrirda jonli ko‘rish bilan kod yozadi va tekshiruvga yuboradi."],
    ["Запустить код", "Кодду иштетүү", "Kodni ishga tushirish"],
    ["Результат работы: {}", "Иштин жыйынтыгы: {1}", "Ish natijasi: {1}"],
    ["Заказ оформлен!", "Буйрутма берилди!", "Buyurtma rasmiylashtirildi!"],
    ["Списано {} коинов. Заказ можно забрать в академии.", "{1} койн алынды. Буйрутманы академиядан алса болот.", "{1} koin yechildi. Buyurtmani akademiyadan olish mumkin."],
    ["Мои заказы", "Менин буйрутмаларым", "Mening buyurtmalarim"],
    ["Ждёт выдачи", "Берилүүнү күтүүдө", "Berilishini kutmoqda"],
    ["Выдан", "Берилди", "Berildi"],
    ["Отменён", "Жокко чыгарылды", "Bekor qilindi"],
    ["Недостаточно коинов", "Койндор жетишсиз", "Koinlar yetarli emas"],
    ["Корзина пуста", "Себет бош", "Savat bo‘sh"],
    // кабинет ученика 2.1: баллы, коины, рейтинг, магазин, редактор кода
    ["Отлично", "Эң сонун", "Ajoyib"],
  ];
  const DAY = { ky: ['Жк', 'Дш', 'Шш', 'Шр', 'Бш', 'Жм', 'Иш'], uz: ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'] };
  const RU_DAY = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const PLURAL = [ // все формы числительных → одна каноническая, под неё написаны шаблоны
    [/(\d+) (?:ученика|учеников)(?![а-яё])/g, '$1 ученик'], [/(\d+) (?:урока|уроков)(?![а-яё])/g, '$1 урок'],
    [/(\d+) (?:ссылки|ссылок)(?![а-яё])/g, '$1 ссылка'], [/(\d+) (?:вопроса|вопросов)(?![а-яё])/g, '$1 вопрос'],
    [/(\d+) (?:балла|баллов)(?![а-яё])/g, '$1 балл'], [/(\d+) (?:пропуска|пропусков)(?![а-яё])/g, '$1 пропуск'],
    [/(\d+) (?:правильных ответа|правильных ответов)(?![а-яё])/g, '$1 правильный ответ'],
    [/(\d+) (?:задания|заданий)(?![а-яё])/g, '$1 задание'], [/(\d+) (?:теста|тестов)(?![а-яё])/g, '$1 тест'],
  ];
  const CYR = /[А-Яа-яЁё]/;
  const SKIP = 'textarea,pre,code,.prose,.answer,.feedback .fb,script,style,[data-notr]';

  /* ---- состояние ---- */
  let lang = 'ru';
  try { const s = localStorage.getItem(KEY); if (LANGS[s]) lang = s; else { const n = (navigator.language || '').slice(0, 2); if (LANGS[n]) lang = n; } } catch (e) { /* без хранилища */ }
  let exact = null, pats = null;
  function build() {
    exact = new Map(); pats = [];
    const col = lang === 'ky' ? 1 : 2;
    D.forEach(row => {
      const k = row[0], v = row[col];
      if (k.includes('{}')) {
        const re = new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\}/g, '([^·]+?)') + '$');
        pats.push([re, v]);
      } else exact.set(k, v);
    });
    pats.sort((a, b) => b[0].source.length - a[0].source.length);
  }
  function pre(s) {
    PLURAL.forEach(([re, to]) => { s = s.replace(re, to); });
    return s.replace(/(?<![А-Яа-яЁё])(Вс|Пн|Вт|Ср|Чт|Пт|Сб)(?![А-Яа-яЁё])/g, m => DAY[lang][RU_DAY.indexOf(m)]);
  }
  function one(s) {
    if (exact.has(s)) return exact.get(s);
    for (const [re, v] of pats) { const m = s.match(re); if (m) return v.replace(/\{(\d)\}/g, (x, i) => m[Number(i)] || ''); }
    return null;
  }
  function core(s) {
    let r = one(s); if (r !== null) return r;
    const n = pre(s);
    r = one(n); if (r !== null) return r;
    if (/ · | — /.test(n)) {
      const parts = n.split(/( · | — )/); let hit = false;
      const out = parts.map(p => { if (p === ' · ' || p === ' — ') return p; const t = one(p.trim()); if (t === null) return p; hit = true; return t; });
      if (hit) return out.join('');
    }
    return n;
  }
  function tr(s) {
    if (lang === 'ru' || !s || !CYR.test(s)) return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), c = m[2].replace(/\s+/g, ' ');
    if (!c) return s;
    const out = core(c);
    return out === c ? s : m[1] + out + m[3];
  }

  /* ---- применение к странице ---- */
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const done = new WeakMap();
  const skip = el => !el || (el.closest && el.closest(SKIP));
  function node(n) {
    if (n.nodeType === 3) {
      if (done.get(n) === n.data || skip(n.parentElement)) return;
      const t = tr(n.data); if (t !== n.data) n.data = t; done.set(n, n.data);
    } else if (n.nodeType === 1) {
      if (/^(SCRIPT|STYLE)$/.test(n.tagName)) return;
      ATTRS.forEach(a => { const v = n.getAttribute && n.getAttribute(a); if (v && CYR.test(v)) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } });
      if (n.matches && n.matches(SKIP)) return;
      n.childNodes.forEach(node);
    }
  }
  let obs = null;
  function apply(root) {
    if (lang === 'ru') return;
    if (obs) obs.disconnect();
    node(root || document.documentElement);
    if (obs) observe();
  }
  function observe() { obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }
  function start() {
    document.documentElement.lang = lang;
    build();
    obs = new MutationObserver(list => {
      obs.disconnect();
      list.forEach(m => {
        if (m.type === 'childList') m.addedNodes.forEach(node);
        else if (m.type === 'characterData') node(m.target);
        else if (m.type === 'attributes') node(m.target);
      });
      observe();
    });
    apply(); observe();
  }
  function setLang(l) {
    if (!LANGS[l] || l === lang) return;
    lang = l;
    try { localStorage.setItem(KEY, l); } catch (e) { /* ok */ }
    document.documentElement.lang = l; build();
    window.dispatchEvent(new Event('nc-lang'));
  }
  const switcher = () => `<div class="lang" role="group" aria-label="Language">${Object.keys(LANGS).map(k => `<button type="button" class="${k === lang ? 'on' : ''}" data-action="lang" data-lang="${k}" aria-pressed="${k === lang}">${LANGS[k]}</button>`).join('')}</div>`;

  window.NC = { get lang() { return lang; }, get locale() { return LOCALE[lang]; }, setLang, switcher, tr };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
