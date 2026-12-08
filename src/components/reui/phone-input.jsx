"use client";
import { createContext, useContext, useMemo, useRef, useState } from "react"
import * as BasePhoneInput from "react-phone-number-input"
import flags from "react-phone-number-input/flags"

import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ChevronDownIcon, GlobeIcon } from "lucide-react"

const PhoneInputContext = createContext({
  variant: "default",
  popupClassName: undefined,
  scrollAreaClassName: undefined,
})

function PhoneInput({
  className,
  variant,
  popupClassName,
  scrollAreaClassName,
  onChange,
  value,
  ...props
}) {
  const phoneInputSize = variant || "default"
  return (
    <PhoneInputContext.Provider
      value={{ variant: phoneInputSize, popupClassName, scrollAreaClassName }}
    >
      <BasePhoneInput.default
        className={cn(
          "flex",
          props["aria-invalid"] &&
            "[&_*[data-slot=combobox-trigger]]:border-destructive [&_*[data-slot=combobox-trigger]]:ring-destructive/50",
          className
        )}
        flagComponent={FlagComponent}
        countrySelectComponent={CountrySelect}
        inputComponent={InputComponent}
        smartCaret={false}
        value={value || undefined}
        onChange={(value) => onChange?.(value || (""))}
        {...props}
      />
    </PhoneInputContext.Provider>
  );
}

function InputComponent({
  className,
  ...props
}) {
  const { variant } = useContext(PhoneInputContext)

  return (
    <Input
      className={cn(
        "ring-none! rounded-s-none outline-none! focus:z-1",
        variant === "sm" &&
          "h-7",
        variant === "lg" &&
          "h-9",
        className
      )}
      {...props}
    />
  )
}

function CountrySelect({
  disabled,
  value: selectedCountry,
  options: countryList,
  onChange
}) {
  const { variant, popupClassName } = useContext(PhoneInputContext)
  const [searchValue, setSearchValue] = useState("")
  // The list is placed in here, not at the end of <body>, so it scrolls with
  // the page instead of catching up a moment later.
  const containerRef = useRef(null)
  const searchRef = useRef(null)

  // Only countries with a code render as rows (the library's "International"
  // option has none), so the rows, the empty state and the list's guard below
  // count the same entries.
  const filteredCountries = useMemo(() => {
    const query = searchValue.trim().toLowerCase()
    return countryList.filter(
      ({ value, label }) => value && `${label} +${BasePhoneInput.getCountryCallingCode(value)}`.toLowerCase().includes(query)
    )
  }, [countryList, searchValue])

  return (
    <div ref={containerRef} className="relative flex">
    <Combobox
      // Focusing the search box the usual way scrolls the page, so do it without.
      onOpenChange={(open) => {
        if (open) setTimeout(() => searchRef.current?.focus({ preventScroll: true }))
      }}
      items={filteredCountries}
      filter={null}
      value={selectedCountry || ""}
      onValueChange={(country) => {
        if (country) {
          onChange(country)
        }
      }}
    >
      <ComboboxTrigger
        render={
          <Button
            variant="outline"
            size={variant}
            className={cn(
              "rounded-s-lg rounded-e-none flex gap-1 border-e-0 px-2.5 py-0 leading-none hover:bg-transparent focus:z-10 data-pressed:bg-transparent",
              disabled && "opacity-50"
            )}
            disabled={disabled}
          >
            <span className="sr-only">
              <ComboboxValue />
            </span>
            <FlagComponent
              country={selectedCountry}
              countryName={selectedCountry}
            />
            <ChevronDownIcon className="size-4 opacity-60" />
          </Button>
        }
      />
      <ComboboxContent
        container={containerRef}
        initialFocus={false}
        // Always below the field, never flipped above it.
        collisionAvoidance={{ side: "none" }}
        className={cn(
          "w-xs *:data-[slot=input-group]:bg-transparent",
          popupClassName
        )}
      >
        <ComboboxInput
          ref={searchRef}
          placeholder="Country or code, e.g. +92"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          showTrigger={false}
          className="border-input focus-visible:border-border rounded-none border-0 px-0 py-2.5 shadow-none ring-0! outline-none! focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <ComboboxSeparator />
        <ComboboxEmpty className="px-4 py-2.5 text-sm">
          No country found.
        </ComboboxEmpty>
        {/* The rows scroll inside the list's own max height, its per-style
            padding moved inside, so the last country can be reached; the list
            itself must not scroll too. Not rendered while nothing matches: an
            emptied scroll area kept its old thumb below the popup. */}
        <ComboboxList className="max-h-60 p-0">
          {filteredCountries.length > 0 && (
            <div className="relative flex max-h-[inherit]">
              <div className="p-1 flex max-h-[inherit] w-full scroll-pt-2 scroll-pb-2 flex-col overscroll-contain">
                <ScrollArea className="size-full min-h-0 **:data-[slot=scroll-area-scrollbar]:m-0 [&_[data-slot=scroll-area-viewport]]:h-full [&_[data-slot=scroll-area-viewport]]:overscroll-contain">
                  {filteredCountries.map((item) =>
                    item.value ? (
                      <ComboboxItem
                        key={item.value}
                        value={item.value}
                        className="flex items-center gap-2"
                      >
                        <FlagComponent
                          country={item.value}
                          countryName={item.label}
                        />
                        <span className="flex-1 text-sm">{item.label}</span>
                        <span className="text-foreground/50 text-sm">
                          {`+${BasePhoneInput.getCountryCallingCode(item.value)}`}
                        </span>
                      </ComboboxItem>
                    ) : null
                  )}
                </ScrollArea>
              </div>
            </div>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
    </div>
  );
}

function FlagComponent({
  country,
  countryName
}) {
  const Flag = flags[country]

  return (
    <span className="flex h-4 w-4 items-center justify-center [&_svg:not([class*='size-'])]:size-full! [&_svg:not([class*='size-'])]:rounded-[5px]">
      {Flag ? (
        <Flag title={countryName} />
      ) : (
        <GlobeIcon className="size-4 opacity-60" />
      )}
    </span>
  )
}

export { PhoneInput }