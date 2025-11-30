from googletrans import Translator

class TranslationService:
    def __init__(self):
        self.translator = Translator()
    
    def translate(self, text, source_lang, target_langs):
        results = {}
        for target in target_langs:
            if source_lang == target:
                results[target] = text
            else:
                try:
                    results[target] = self.translator.translate(text, src=source_lang, dest=target).text
                except:
                    results[target] = text
        return results