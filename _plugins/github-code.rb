# frozen_string_literal: true
#
# Fetches code from GitHub while the site builds, for _includes/github-code.html.
#
#   {{ "https://github.com/OWNER/REPO/tree/main/some/folder" | github_code }}
#   {{ "https://github.com/OWNER/REPO/blob/main/some/file.ino" | github_code }}
#   {{ url | github_code: "main.ino, config.h" }}    only these files, in this order
#
# Gives a list of { name, lang, text, url } for the files in the folder (not
# its sub-folders), or for the one file. The code is fetched again on every
# build, so the post shows whatever is on GitHub when the site was last built.
# Set GITHUB_TOKEN (the deploy workflow does) to avoid GitHub's rate limit.

require "json"
require "net/http"
require "rouge"
require "uri"

module Jekyll
  module GithubCodeFilter
    MAX_BYTES = 300_000
    EXTRA_LANGS = {
      ".ino" => "cpp", ".pde" => "cpp", ".h" => "cpp", ".hpp" => "cpp",
    }.freeze
    CACHE = {} # one fetch per link per build

    def github_code(link, only = nil)
      link = link.to_s.strip
      CACHE[[link, only]] ||= fetch_all(link, only)
    rescue StandardError => e
      Jekyll.logger.warn "github_code:", "#{link}: #{e.message}"
      []
    end

    private

    def fetch_all(link, only)
      m = link.match(%r!\Ahttps://github\.com/([^/]+)/([^/]+)(?:/(?:tree|blob)/([^/]+)(?:/(.*))?)?/?\z!)
      raise "not a github.com folder or file link" unless m

      owner, repo, ref, path = m[1], m[2], m[3], m[4].to_s
      api = "https://api.github.com/repos/#{owner}/#{repo}/contents/#{path.split('/').map { |p| URI.encode_www_form_component(URI.decode_www_form_component(p)).gsub('+', '%20') }.join('/')}"
      api += "?ref=#{URI.encode_www_form_component(ref)}" if ref

      list = JSON.parse(get(api, :api => true))
      list = [list] if list.is_a?(Hash)
      files = list.select { |f| f["type"] == "file" && f["size"].to_i <= MAX_BYTES }
      files.sort_by! { |f| f["name"].downcase }

      if only.to_s.strip != ""
        wanted = only.split(",").map(&:strip).reject(&:empty?)
        files = wanted.filter_map { |w| files.find { |f| f["name"] == w } }
      end

      files.filter_map do |f|
        text = get(f["download_url"]).force_encoding("UTF-8")
        next if text.include?("\0") || !text.valid_encoding? # skip binary files

        {
          "name" => f["name"],
          "lang" => lang_for(f["name"]),
          "text" => text.gsub("\r\n", "\n").chomp,
          "url" => f["html_url"],
        }
      end
    end

    def get(url, api: false)
      uri = URI(url)
      req = Net::HTTP::Get.new(uri)
      req["User-Agent"] = "jekyll-github-code"
      if api
        req["Accept"] = "application/vnd.github+json"
        token = ENV["GITHUB_TOKEN"].to_s
        req["Authorization"] = "Bearer #{token}" unless token.empty?
      end
      res = Net::HTTP.start(uri.host, uri.port, :use_ssl => true, :open_timeout => 15, :read_timeout => 30) do |http|
        http.request(req)
      end
      raise "#{res.code} #{res.message} from #{uri.host}" unless res.is_a?(Net::HTTPSuccess)

      res.body
    end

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

Liquid::Template.register_filter(Jekyll::GithubCodeFilter)
