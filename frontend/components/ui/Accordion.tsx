'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { ReactNode } from 'react';

interface AccordionItem {
  question: string;
  answer: ReactNode;
}

interface AccordionProps {
  items: AccordionItem[];
}

export default function Accordion({ items }: AccordionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <div className="border-t border-border">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <div
            key={index}
            className="border-b border-border overflow-hidden"
          >
            <button
              onClick={() => toggle(index)}
              className="w-full flex items-center justify-between py-5 text-left min-h-[48px]"
              aria-expanded={isOpen}
            >
              <span className="font-body font-medium text-text-primary pr-4 text-base md:text-lg">
                {item.question}
              </span>
              <ChevronDown
                className={`w-5 h-5 text-text-secondary shrink-0 transition-transform duration-300 ${
                  isOpen ? 'rotate-180 text-accent' : ''
                }`}
              />
            </button>
            <div
              className={`overflow-hidden transition-all duration-300 ease-out ${
                isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
              }`}
            >
              <div className="pb-5 pr-8 text-text-secondary leading-relaxed text-[15px]">
                {item.answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
