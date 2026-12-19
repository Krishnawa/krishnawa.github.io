# frozen_string_literal: true
#
# Reads code files for _includes/code.html.
#
#   {{ "assets/code/beewatch-gps" | code_files }}            every file in the folder
#   {{ "assets/code/beewatch-gps" | code_files: "main.cpp, gps.h" }}   only these, in this order
#   {{ "assets/code/blink/blink.ino" | code_files }}         one file
#
# Gives a list of { name, path, lang, text } for the include to show.
# The files stay in assets/ so Jekyll copies them to the site and the
# download buttons can point at them.

require "rouge"

module Jekyll
  module CodeFilesFilter
    # extensions Rouge doesn't guess on its own
    EXTRA_LANGS = {
      ".ino" => "cpp",
      ".pde" => "cpp",
      ".h" => "cpp", # Rouge can't tell C, C++ and Objective-C apart here
      ".hpp" => "cpp",
      ".kicad_sch" => "lisp",
      ".kicad_pcb" => "lisp",
    }.freeze

    def code_files(path, only = nil)
      site = @context.registers[:site]
      root = File.expand_path(site.source)
      full = File.expand_path(path.to_s.sub(%r!\A/+!, ""), root)

      unless full.start_with?(root + File::SEPARATOR) && File.exist?(full)
        Jekyll.logger.warn "code_files:", "#{path} not found"
        return []
      end

      files =
        if File.directory?(full)
          names = Dir.children(full).select { |n| File.file?(File.join(full, n)) && !n.start_with?(".") }.sort
          if only.to_s.strip != ""
            wanted = only.split(",").map(&:strip).reject(&:empty?)
            missing = wanted - names
            Jekyll.logger.warn "code_files:", "#{path}: no #{missing.join(', ')}" unless missing.empty?
            names = wanted & names
          end
          names.map { |n| File.join(full, n) }
        else
          [full]
        end

      files.map do |f|
        name = File.basename(f)
        {
          "name" => name,
          "path" => "/" + f.delete_prefix(root + File::SEPARATOR).tr("\\", "/"),
          "lang" => lang_for(name),
          "text" => File.read(f, :encoding => "UTF-8").gsub("\r\n", "\n").chomp,
        }
      end
    end

    private

    def lang_for(name)
      ext = File.extname(name).downcase
      return EXTRA_LANGS[ext] if EXTRA_LANGS.key?(ext)

      lexer = Rouge::Lexer.guess_by_filename(name)
      lexer == Rouge::Lexers::PlainText ? "plaintext" : lexer.tag
    rescue Rouge::Guesser::Ambiguous => e
      e.alternatives.map(&:tag).min || "plaintext"
    rescue StandardError
      "plaintext"
    end
  end
end

Liquid::Template.register_filter(Jekyll::CodeFilesFilter)
